import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { restaurantsTable, reservationsTable, usersTable, customerProfilesTable } from '../db/schema';
import { checkAvailability } from '../handlers/check_availability';
import { eq } from 'drizzle-orm';

describe('checkAvailability', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testRestaurantId: number;
  let testUserId: number;
  let testCustomerId: number;

  beforeEach(async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid-123',
        email: 'test@example.com',
        role: 'customer',
        first_name: 'Test',
        last_name: 'User',
        preferred_language: 'en'
      })
      .returning()
      .execute();
    testUserId = userResult[0].id;

    // Create test restaurant
    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'restaurant@test.com',
        phone: '+1234567890',
        address: '123 Test St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: {
          monday: '09:00-22:00',
          tuesday: '09:00-22:00',
          wednesday: '09:00-22:00',
          thursday: '09:00-22:00',
          friday: '09:00-23:00',
          saturday: '10:00-23:00',
          sunday: 'closed'
        },
        booking_policies: { cancellation: '24h notice required' },
        max_party_size: 8,
        advance_booking_days: 30,
        booking_window_hours: 2,
        is_active: true
      })
      .returning()
      .execute();
    testRestaurantId = restaurantResult[0].id;

    // Create test customer profile
    const customerResult = await db.insert(customerProfilesTable)
      .values({
        user_id: testUserId,
        tenant_id: testRestaurantId,
        total_reservations: 0,
        no_show_count: 0,
        vip_status: false
      })
      .returning()
      .execute();
    testCustomerId = customerResult[0].id;
  });

  it('should return available time slots for a valid date and party size', async () => {
    // Find next Monday to ensure consistent opening hours (09:00-22:00)
    const monday = new Date();
    const daysUntilMonday = (1 + 7 - monday.getDay()) % 7 || 7; // Next Monday
    monday.setDate(monday.getDate() + daysUntilMonday);
    monday.setHours(0, 0, 0, 0);

    const slots = await checkAvailability(testRestaurantId, monday, 2);

    expect(slots.length).toBeGreaterThan(0);
    
    // Should have slots between 09:00 and 20:00 (2 hours before 22:00 closing)
    const firstSlot = slots[0];
    const lastSlot = slots[slots.length - 1];
    
    expect(firstSlot.time).toEqual('09:00');
    expect(lastSlot.time).toEqual('20:00');
    
    // All slots should be available initially
    slots.forEach(slot => {
      expect(slot.available).toBe(true);
      expect(slot.reason).toBeUndefined();
    });
  });

  it('should handle weekend hours correctly', async () => {
    // Test Saturday (opens at 10:00)
    const saturday = new Date();
    saturday.setDate(saturday.getDate() + (6 - saturday.getDay())); // Next Saturday
    if (saturday.getDay() !== 6) {
      saturday.setDate(saturday.getDate() + 7);
    }
    saturday.setHours(0, 0, 0, 0);

    const slots = await checkAvailability(testRestaurantId, saturday, 2);

    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0].time).toEqual('10:00'); // Saturday opens at 10:00
    expect(slots[slots.length - 1].time).toEqual('21:00'); // 2 hours before 23:00 closing
  });

  it('should return empty array for closed days', async () => {
    // Find next Sunday
    const sunday = new Date();
    sunday.setDate(sunday.getDate() + (7 - sunday.getDay()));
    if (sunday.getDay() !== 0) {
      sunday.setDate(sunday.getDate() + 7);
    }
    sunday.setHours(0, 0, 0, 0);

    const slots = await checkAvailability(testRestaurantId, sunday, 2);

    expect(slots).toHaveLength(0);
  });

  it('should return empty array for party size exceeding maximum', async () => {
    const monday = new Date();
    const daysUntilMonday = (1 + 7 - monday.getDay()) % 7 || 7; // Next Monday
    monday.setDate(monday.getDate() + daysUntilMonday);
    monday.setHours(0, 0, 0, 0);

    const slots = await checkAvailability(testRestaurantId, monday, 10); // Exceeds max of 8

    expect(slots).toHaveLength(0);
  });

  it('should return empty array for bookings beyond advance booking policy', async () => {
    const farFuture = new Date();
    farFuture.setDate(farFuture.getDate() + 35); // Beyond 30-day limit
    farFuture.setHours(0, 0, 0, 0);

    const slots = await checkAvailability(testRestaurantId, farFuture, 2);

    expect(slots).toHaveLength(0);
  });

  it('should return empty array for bookings within booking window', async () => {
    const today = new Date();
    // Set to today but 1 hour from now (less than 2-hour window)
    today.setHours(today.getHours() + 1, 0, 0, 0);

    const slots = await checkAvailability(testRestaurantId, today, 2);

    expect(slots).toHaveLength(0);
  });

  it('should mark slots as unavailable when fully booked', async () => {
    const monday = new Date();
    const daysUntilMonday = (1 + 7 - monday.getDay()) % 7 || 7; // Next Monday
    monday.setDate(monday.getDate() + daysUntilMonday);
    monday.setHours(0, 0, 0, 0);

    // Create a reservation that fills capacity at 12:00
    await db.insert(reservationsTable)
      .values({
        tenant_id: testRestaurantId,
        customer_id: testCustomerId,
        reservation_date: monday.toISOString().split('T')[0],
        reservation_time: '12:00',
        party_size: 8, // Full capacity
        status: 'confirmed',
        customer_name: 'Test Customer',
        customer_email: 'customer@test.com',
        customer_phone: '+1234567890',
        confirmation_code: 'TEST123'
      })
      .execute();

    const slots = await checkAvailability(testRestaurantId, monday, 2);

    // Find slots around 12:00 that should be unavailable due to overlap
    const unavailableSlots = slots.filter(slot => !slot.available);
    
    expect(unavailableSlots.length).toBeGreaterThan(0);
    unavailableSlots.forEach(slot => {
      expect(slot.reason).toEqual('Fully booked');
    });
  });

  it('should handle overlapping reservations correctly', async () => {
    const monday = new Date();
    const daysUntilMonday = (1 + 7 - monday.getDay()) % 7 || 7; // Next Monday
    monday.setDate(monday.getDate() + daysUntilMonday);
    monday.setHours(0, 0, 0, 0);

    // Create reservations at 12:00 and 13:00 with party size 4 each
    await db.insert(reservationsTable)
      .values([
        {
          tenant_id: testRestaurantId,
          customer_id: testCustomerId,
          reservation_date: monday.toISOString().split('T')[0],
          reservation_time: '12:00',
          party_size: 4,
          status: 'confirmed',
          customer_name: 'Customer One',
          customer_email: 'customer1@test.com',
          customer_phone: '+1234567890',
          confirmation_code: 'TEST123'
        },
        {
          tenant_id: testRestaurantId,
          customer_id: testCustomerId,
          reservation_date: monday.toISOString().split('T')[0],
          reservation_time: '13:00',
          party_size: 4,
          status: 'confirmed',
          customer_name: 'Customer Two',
          customer_email: 'customer2@test.com',
          customer_phone: '+1234567890',
          confirmation_code: 'TEST456'
        }
      ])
      .execute();

    const slots = await checkAvailability(testRestaurantId, monday, 2);

    // Slots between 12:00-14:00 should be unavailable due to overlapping reservations
    const slot1200 = slots.find(slot => slot.time === '12:00');
    const slot1230 = slots.find(slot => slot.time === '12:30');
    const slot1300 = slots.find(slot => slot.time === '13:00');
    const slot1330 = slots.find(slot => slot.time === '13:30');

    expect(slot1200?.available).toBe(false);
    expect(slot1230?.available).toBe(false);
    expect(slot1300?.available).toBe(false);
    expect(slot1330?.available).toBe(false);
  });

  it('should ignore cancelled and no-show reservations', async () => {
    const monday = new Date();
    const daysUntilMonday = (1 + 7 - monday.getDay()) % 7 || 7; // Next Monday
    monday.setDate(monday.getDate() + daysUntilMonday);
    monday.setHours(0, 0, 0, 0);

    // Create cancelled and no-show reservations that would otherwise block availability
    await db.insert(reservationsTable)
      .values([
        {
          tenant_id: testRestaurantId,
          customer_id: testCustomerId,
          reservation_date: monday.toISOString().split('T')[0],
          reservation_time: '12:00',
          party_size: 8, // Full capacity
          status: 'cancelled',
          customer_name: 'Cancelled Customer',
          customer_email: 'cancelled@test.com',
          customer_phone: '+1234567890',
          confirmation_code: 'CANCELLED123'
        },
        {
          tenant_id: testRestaurantId,
          customer_id: testCustomerId,
          reservation_date: monday.toISOString().split('T')[0],
          reservation_time: '13:00',
          party_size: 8, // Full capacity
          status: 'no_show',
          customer_name: 'No Show Customer',
          customer_email: 'noshow@test.com',
          customer_phone: '+1234567890',
          confirmation_code: 'NOSHOW456'
        }
      ])
      .execute();

    const slots = await checkAvailability(testRestaurantId, monday, 2);

    // All slots should be available since cancelled/no-show reservations are ignored
    slots.forEach(slot => {
      expect(slot.available).toBe(true);
      expect(slot.reason).toBeUndefined();
    });
  });

  it('should return empty array for inactive restaurants', async () => {
    // Deactivate restaurant
    await db.update(restaurantsTable)
      .set({ is_active: false })
      .where(eq(restaurantsTable.id, testRestaurantId))
      .execute();

    const monday = new Date();
    const daysUntilMonday = (1 + 7 - monday.getDay()) % 7 || 7; // Next Monday
    monday.setDate(monday.getDate() + daysUntilMonday);
    monday.setHours(0, 0, 0, 0);

    const slots = await checkAvailability(testRestaurantId, monday, 2);

    expect(slots).toHaveLength(0);
  });

  it('should throw error for non-existent restaurant', async () => {
    const monday = new Date();
    const daysUntilMonday = (1 + 7 - monday.getDay()) % 7 || 7; // Next Monday
    monday.setDate(monday.getDate() + daysUntilMonday);
    monday.setHours(0, 0, 0, 0);

    await expect(checkAvailability(99999, monday, 2)).rejects.toThrow(/Restaurant not found/i);
  });
});