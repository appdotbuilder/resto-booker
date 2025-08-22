import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable, customerProfilesTable, reservationsTable } from '../db/schema';
import { type GetReservationsInput } from '../schema';
import { getReservations } from '../handlers/get_reservations';

describe('getReservations', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Test data setup helper
  const setupTestData = async () => {
    // Create test restaurant
    const restaurant = await db.insert(restaurantsTable).values({
      name: 'Test Restaurant',
      email: 'test@restaurant.com',
      phone: '+1234567890',
      address: '123 Test St',
      city: 'Test City',
      country: 'Test Country',
      timezone: 'UTC',
      opening_hours: { monday: '09:00-22:00' },
      max_party_size: 8,
      advance_booking_days: 30,
      booking_window_hours: 2
    }).returning().execute();

    // Create test user
    const user = await db.insert(usersTable).values({
      firebase_uid: 'test-uid-123',
      email: 'customer@test.com',
      role: 'customer',
      tenant_id: restaurant[0].id,
      first_name: 'John',
      last_name: 'Doe',
      preferred_language: 'en'
    }).returning().execute();

    // Create customer profile
    const customerProfile = await db.insert(customerProfilesTable).values({
      user_id: user[0].id,
      tenant_id: restaurant[0].id,
      notes: 'VIP customer',
      vip_status: true
    }).returning().execute();

    return {
      restaurant: restaurant[0],
      user: user[0],
      customerProfile: customerProfile[0]
    };
  };

  const createTestReservation = async (
    tenantId: number,
    customerId: number,
    overrides: Partial<any> = {}
  ) => {
    const defaultReservation = {
      tenant_id: tenantId,
      customer_id: customerId,
      reservation_date: '2024-01-15',
      reservation_time: '19:00',
      party_size: 4,
      status: 'confirmed' as const,
      customer_name: 'John Doe',
      customer_email: 'john@test.com',
      customer_phone: '+1234567890',
      confirmation_code: `CONF${Math.random().toString(36).substring(7).toUpperCase()}`,
      ...overrides
    };

    const result = await db.insert(reservationsTable)
      .values(defaultReservation)
      .returning()
      .execute();

    return result[0];
  };

  it('should get reservations with basic pagination', async () => {
    const { restaurant, customerProfile } = await setupTestData();

    // Create multiple test reservations
    await createTestReservation(restaurant.id, customerProfile.id, { 
      reservation_date: '2024-01-15',
      status: 'confirmed'
    });
    await createTestReservation(restaurant.id, customerProfile.id, { 
      reservation_date: '2024-01-16',
      status: 'pending' 
    });
    await createTestReservation(restaurant.id, customerProfile.id, { 
      reservation_date: '2024-01-17',
      status: 'confirmed' 
    });

    const input: GetReservationsInput = {
      tenant_id: restaurant.id,
      page: 1,
      limit: 20
    };

    const result = await getReservations(input);

    expect(result).toHaveLength(3);
    expect(result[0].tenant_id).toEqual(restaurant.id);
    expect(result[0].customer_id).toEqual(customerProfile.id);
    expect(result[0].reservation_date).toBeInstanceOf(Date);
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);

    // Should be ordered by date descending (most recent first)
    expect(result[0].reservation_date.getTime()).toBeGreaterThan(result[1].reservation_date.getTime());
    expect(result[1].reservation_date.getTime()).toBeGreaterThan(result[2].reservation_date.getTime());
  });

  it('should enforce tenant isolation', async () => {
    const { restaurant, customerProfile } = await setupTestData();

    // Create another restaurant
    const otherRestaurant = await db.insert(restaurantsTable).values({
      name: 'Other Restaurant',
      email: 'other@restaurant.com',
      phone: '+9876543210',
      address: '456 Other St',
      city: 'Other City',
      country: 'Other Country',
      timezone: 'UTC',
      opening_hours: { monday: '10:00-23:00' },
      max_party_size: 6,
      advance_booking_days: 14,
      booking_window_hours: 1
    }).returning().execute();

    // Create reservations for both restaurants
    await createTestReservation(restaurant.id, customerProfile.id);
    await createTestReservation(otherRestaurant[0].id, customerProfile.id);

    const input: GetReservationsInput = {
      tenant_id: restaurant.id,
      page: 1,
      limit: 20
    };

    const result = await getReservations(input);

    expect(result).toHaveLength(1);
    expect(result[0].tenant_id).toEqual(restaurant.id);
  });

  it('should filter by date range', async () => {
    const { restaurant, customerProfile } = await setupTestData();

    // Create reservations with different dates
    await createTestReservation(restaurant.id, customerProfile.id, { 
      reservation_date: '2024-01-10' 
    });
    await createTestReservation(restaurant.id, customerProfile.id, { 
      reservation_date: '2024-01-15' 
    });
    await createTestReservation(restaurant.id, customerProfile.id, { 
      reservation_date: '2024-01-20' 
    });

    const input: GetReservationsInput = {
      tenant_id: restaurant.id,
      date_from: new Date('2024-01-12'),
      date_to: new Date('2024-01-18'),
      page: 1,
      limit: 20
    };

    const result = await getReservations(input);

    expect(result).toHaveLength(1);
    expect(result[0].reservation_date.toISOString().split('T')[0]).toBe('2024-01-15');
  });

  it('should filter by status', async () => {
    const { restaurant, customerProfile } = await setupTestData();

    // Create reservations with different statuses
    await createTestReservation(restaurant.id, customerProfile.id, { status: 'pending' });
    await createTestReservation(restaurant.id, customerProfile.id, { status: 'confirmed' });
    await createTestReservation(restaurant.id, customerProfile.id, { status: 'cancelled' });

    const input: GetReservationsInput = {
      tenant_id: restaurant.id,
      status: 'confirmed',
      page: 1,
      limit: 20
    };

    const result = await getReservations(input);

    expect(result).toHaveLength(1);
    expect(result[0].status).toBe('confirmed');
  });

  it('should filter by customer_id', async () => {
    const { restaurant, customerProfile } = await setupTestData();

    // Create another customer
    const otherUser = await db.insert(usersTable).values({
      firebase_uid: 'test-uid-456',
      email: 'other@test.com',
      role: 'customer',
      tenant_id: restaurant.id,
      first_name: 'Jane',
      last_name: 'Smith',
      preferred_language: 'en'
    }).returning().execute();

    const otherCustomerProfile = await db.insert(customerProfilesTable).values({
      user_id: otherUser[0].id,
      tenant_id: restaurant.id,
      vip_status: false
    }).returning().execute();

    // Create reservations for both customers
    await createTestReservation(restaurant.id, customerProfile.id);
    await createTestReservation(restaurant.id, otherCustomerProfile[0].id);

    const input: GetReservationsInput = {
      tenant_id: restaurant.id,
      customer_id: customerProfile.id,
      page: 1,
      limit: 20
    };

    const result = await getReservations(input);

    expect(result).toHaveLength(1);
    expect(result[0].customer_id).toEqual(customerProfile.id);
  });

  it('should handle pagination correctly', async () => {
    const { restaurant, customerProfile } = await setupTestData();

    // Create multiple reservations
    const reservations = [];
    for (let i = 0; i < 5; i++) {
      reservations.push(
        await createTestReservation(restaurant.id, customerProfile.id, {
          reservation_date: `2024-01-${15 + i}`,
          confirmation_code: `CONF${i}`
        })
      );
    }

    // Test first page
    const firstPageInput: GetReservationsInput = {
      tenant_id: restaurant.id,
      page: 1,
      limit: 2
    };

    const firstPage = await getReservations(firstPageInput);
    expect(firstPage).toHaveLength(2);

    // Test second page
    const secondPageInput: GetReservationsInput = {
      tenant_id: restaurant.id,
      page: 2,
      limit: 2
    };

    const secondPage = await getReservations(secondPageInput);
    expect(secondPage).toHaveLength(2);

    // Test third page
    const thirdPageInput: GetReservationsInput = {
      tenant_id: restaurant.id,
      page: 3,
      limit: 2
    };

    const thirdPage = await getReservations(thirdPageInput);
    expect(thirdPage).toHaveLength(1);

    // Verify no overlap between pages
    const firstPageIds = firstPage.map(r => r.id);
    const secondPageIds = secondPage.map(r => r.id);
    const thirdPageIds = thirdPage.map(r => r.id);

    expect(firstPageIds.some(id => secondPageIds.includes(id))).toBe(false);
    expect(firstPageIds.some(id => thirdPageIds.includes(id))).toBe(false);
    expect(secondPageIds.some(id => thirdPageIds.includes(id))).toBe(false);
  });

  it('should apply multiple filters together', async () => {
    const { restaurant, customerProfile } = await setupTestData();

    // Create various reservations
    await createTestReservation(restaurant.id, customerProfile.id, {
      reservation_date: '2024-01-15',
      status: 'confirmed'
    });
    await createTestReservation(restaurant.id, customerProfile.id, {
      reservation_date: '2024-01-16',
      status: 'pending'
    });
    await createTestReservation(restaurant.id, customerProfile.id, {
      reservation_date: '2024-01-25',
      status: 'confirmed'
    });

    const input: GetReservationsInput = {
      tenant_id: restaurant.id,
      date_from: new Date('2024-01-14'),
      date_to: new Date('2024-01-20'),
      status: 'confirmed',
      customer_id: customerProfile.id,
      page: 1,
      limit: 20
    };

    const result = await getReservations(input);

    expect(result).toHaveLength(1);
    expect(result[0].status).toBe('confirmed');
    expect(result[0].reservation_date.toISOString().split('T')[0]).toBe('2024-01-15');
    expect(result[0].customer_id).toEqual(customerProfile.id);
  });

  it('should return empty array when no reservations match filters', async () => {
    const { restaurant } = await setupTestData();

    const input: GetReservationsInput = {
      tenant_id: restaurant.id,
      status: 'confirmed',
      page: 1,
      limit: 20
    };

    const result = await getReservations(input);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should handle empty page beyond available data', async () => {
    const { restaurant, customerProfile } = await setupTestData();

    // Create one reservation
    await createTestReservation(restaurant.id, customerProfile.id);

    const input: GetReservationsInput = {
      tenant_id: restaurant.id,
      page: 5, // Far beyond available data
      limit: 20
    };

    const result = await getReservations(input);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });
});