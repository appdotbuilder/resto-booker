import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  usersTable, 
  restaurantsTable, 
  customerProfilesTable, 
  reservationsTable 
} from '../db/schema';
import { type CreateReservationInput } from '../schema';
import { createReservation } from '../handlers/create_reservation';
import { eq, and } from 'drizzle-orm';

describe('createReservation', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUser: any;
  let testRestaurant: any;
  let testCustomerProfile: any;

  beforeEach(async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-firebase-uid',
        email: 'customer@test.com',
        role: 'customer',
        first_name: 'John',
        last_name: 'Doe',
        preferred_language: 'en'
      })
      .returning()
      .execute();
    testUser = userResult[0];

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
        opening_hours: { "monday": "09:00-21:00" },
        max_party_size: 8,
        advance_booking_days: 30,
        booking_window_hours: 2,
        is_active: true
      })
      .returning()
      .execute();
    testRestaurant = restaurantResult[0];

    // Create test customer profile
    const customerProfileResult = await db.insert(customerProfilesTable)
      .values({
        user_id: testUser.id,
        tenant_id: testRestaurant.id,
        total_reservations: 0,
        no_show_count: 0,
        vip_status: false
      })
      .returning()
      .execute();
    testCustomerProfile = customerProfileResult[0];
  });

  const testInput: CreateReservationInput = {
    tenant_id: 0, // Will be set in beforeEach
    customer_id: 0, // Will be set in beforeEach
    reservation_date: new Date('2024-12-25'),
    reservation_time: '19:30',
    party_size: 4,
    customer_name: 'John Doe',
    customer_email: 'john@test.com',
    customer_phone: '+1234567890',
    special_requests: 'Window table please',
    internal_notes: 'Regular customer'
  };

  it('should create a reservation successfully', async () => {
    const input = {
      ...testInput,
      tenant_id: testRestaurant.id,
      customer_id: testCustomerProfile.id
    };

    const result = await createReservation(input);

    // Verify reservation properties
    expect(result.id).toBeDefined();
    expect(result.tenant_id).toBe(testRestaurant.id);
    expect(result.customer_id).toBe(testCustomerProfile.id);
    expect(result.reservation_date).toEqual(new Date('2024-12-25'));
    expect(result.reservation_time).toBe('19:30');
    expect(result.party_size).toBe(4);
    expect(result.status).toBe('pending');
    expect(result.customer_name).toBe('John Doe');
    expect(result.customer_email).toBe('john@test.com');
    expect(result.customer_phone).toBe('+1234567890');
    expect(result.special_requests).toBe('Window table please');
    expect(result.internal_notes).toBe('Regular customer');
    expect(result.table_number).toBeNull();
    expect(result.confirmation_code).toMatch(/^[A-F0-9]{8}$/);
    expect(result.created_by).toBeNull();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save reservation to database', async () => {
    const input = {
      ...testInput,
      tenant_id: testRestaurant.id,
      customer_id: testCustomerProfile.id
    };

    const result = await createReservation(input);

    const reservations = await db.select()
      .from(reservationsTable)
      .where(eq(reservationsTable.id, result.id))
      .execute();

    expect(reservations).toHaveLength(1);
    expect(reservations[0].customer_name).toBe('John Doe');
    expect(reservations[0].status).toBe('pending');
  });

  it('should generate unique confirmation code', async () => {
    const input = {
      ...testInput,
      tenant_id: testRestaurant.id,
      customer_id: testCustomerProfile.id
    };

    const result1 = await createReservation(input);
    const result2 = await createReservation({
      ...input,
      customer_name: 'Jane Doe',
      customer_email: 'jane@test.com'
    });

    expect(result1.confirmation_code).not.toBe(result2.confirmation_code);
    expect(result1.confirmation_code).toMatch(/^[A-F0-9]{8}$/);
    expect(result2.confirmation_code).toMatch(/^[A-F0-9]{8}$/);
  });

  it('should update customer profile total reservations', async () => {
    const input = {
      ...testInput,
      tenant_id: testRestaurant.id,
      customer_id: testCustomerProfile.id
    };

    expect(testCustomerProfile.total_reservations).toBe(0);

    await createReservation(input);

    const updatedProfile = await db.select()
      .from(customerProfilesTable)
      .where(eq(customerProfilesTable.id, testCustomerProfile.id))
      .execute();

    expect(updatedProfile[0].total_reservations).toBe(1);
  });

  it('should handle optional fields correctly', async () => {
    const inputWithoutOptionals = {
      tenant_id: testRestaurant.id,
      customer_id: testCustomerProfile.id,
      reservation_date: new Date('2024-12-25'),
      reservation_time: '19:30',
      party_size: 2,
      customer_name: 'Simple Reservation',
      customer_email: 'simple@test.com',
      customer_phone: '+1111111111'
    };

    const result = await createReservation(inputWithoutOptionals);

    expect(result.special_requests).toBeNull();
    expect(result.internal_notes).toBeNull();
    expect(result.created_by).toBeNull();
  });

  it('should fail when customer profile does not exist', async () => {
    const input = {
      ...testInput,
      tenant_id: testRestaurant.id,
      customer_id: 99999 // Non-existent customer
    };

    await expect(createReservation(input)).rejects.toThrow(/Customer profile not found/i);
  });

  it('should fail when customer profile belongs to different restaurant', async () => {
    // Create another restaurant
    const anotherRestaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Another Restaurant',
        email: 'another@test.com',
        phone: '+9876543210',
        address: '456 Another St',
        city: 'Another City',
        country: 'Another Country',
        timezone: 'UTC',
        opening_hours: { "monday": "10:00-22:00" },
        max_party_size: 6,
        advance_booking_days: 15,
        booking_window_hours: 1
      })
      .returning()
      .execute();

    const input = {
      ...testInput,
      tenant_id: anotherRestaurant[0].id, // Different restaurant
      customer_id: testCustomerProfile.id // Customer belongs to testRestaurant
    };

    await expect(createReservation(input)).rejects.toThrow(/Customer profile not found/i);
  });

  it('should fail when restaurant does not exist', async () => {
    // Create a customer profile that belongs to the non-existent restaurant
    // so we can test the restaurant validation specifically
    const nonExistentTenantId = 99999;
    
    const orphanCustomer = await db.insert(customerProfilesTable)
      .values({
        user_id: testUser.id,
        tenant_id: nonExistentTenantId,
        total_reservations: 0,
        no_show_count: 0,
        vip_status: false
      })
      .returning()
      .execute();

    const input = {
      ...testInput,
      tenant_id: nonExistentTenantId,
      customer_id: orphanCustomer[0].id
    };

    await expect(createReservation(input)).rejects.toThrow(/Restaurant not found/i);
  });

  it('should fail when restaurant is inactive', async () => {
    // Deactivate restaurant
    await db.update(restaurantsTable)
      .set({ is_active: false })
      .where(eq(restaurantsTable.id, testRestaurant.id))
      .execute();

    const input = {
      ...testInput,
      tenant_id: testRestaurant.id,
      customer_id: testCustomerProfile.id
    };

    await expect(createReservation(input)).rejects.toThrow(/Restaurant not found or is inactive/i);
  });

  it('should fail when party size exceeds restaurant maximum', async () => {
    const input = {
      ...testInput,
      tenant_id: testRestaurant.id,
      customer_id: testCustomerProfile.id,
      party_size: 10 // Exceeds max_party_size of 8
    };

    await expect(createReservation(input)).rejects.toThrow(/Party size exceeds maximum allowed \(8\)/i);
  });

  it('should handle created_by field when provided', async () => {
    // Create a staff user
    const staffUser = await db.insert(usersTable)
      .values({
        firebase_uid: 'staff-firebase-uid',
        email: 'staff@test.com',
        role: 'staff',
        tenant_id: testRestaurant.id,
        first_name: 'Staff',
        last_name: 'Member',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const input = {
      ...testInput,
      tenant_id: testRestaurant.id,
      customer_id: testCustomerProfile.id,
      created_by: staffUser[0].id
    };

    const result = await createReservation(input);

    expect(result.created_by).toBe(staffUser[0].id);
  });

  it('should increment customer reservations count correctly with multiple reservations', async () => {
    const input = {
      ...testInput,
      tenant_id: testRestaurant.id,
      customer_id: testCustomerProfile.id
    };

    // Create first reservation
    await createReservation(input);
    
    // Create second reservation
    await createReservation({
      ...input,
      reservation_date: new Date('2024-12-26'),
      customer_email: 'john2@test.com'
    });

    const updatedProfile = await db.select()
      .from(customerProfilesTable)
      .where(eq(customerProfilesTable.id, testCustomerProfile.id))
      .execute();

    expect(updatedProfile[0].total_reservations).toBe(2);
  });
});