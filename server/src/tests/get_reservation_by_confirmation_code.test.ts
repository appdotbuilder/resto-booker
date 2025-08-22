import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable, customerProfilesTable, reservationsTable } from '../db/schema';
import { getReservationByConfirmationCode } from '../handlers/get_reservation_by_confirmation_code';

describe('getReservationByConfirmationCode', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return null for non-existent confirmation code', async () => {
    const result = await getReservationByConfirmationCode('NONEXISTENT123');
    expect(result).toBeNull();
  });

  it('should return reservation for valid confirmation code', async () => {
    // Create prerequisite data
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test_uid_001',
        email: 'customer@test.com',
        role: 'customer',
        first_name: 'John',
        last_name: 'Doe',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'restaurant@test.com',
        phone: '+1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { 'monday': '09:00-21:00' },
        max_party_size: 8,
        advance_booking_days: 30,
        booking_window_hours: 2
      })
      .returning()
      .execute();

    const customerProfileResult = await db.insert(customerProfilesTable)
      .values({
        user_id: userResult[0].id,
        tenant_id: restaurantResult[0].id,
        vip_status: false
      })
      .returning()
      .execute();

    const testReservation = {
      tenant_id: restaurantResult[0].id,
      customer_id: customerProfileResult[0].id,
      reservation_date: '2024-06-15',
      reservation_time: '19:00',
      party_size: 4,
      status: 'confirmed' as const,
      customer_name: 'John Doe',
      customer_email: 'customer@test.com',
      customer_phone: '+1234567890',
      confirmation_code: 'CONF123ABC'
    };

    const reservationResult = await db.insert(reservationsTable)
      .values(testReservation)
      .returning()
      .execute();

    // Test the handler
    const result = await getReservationByConfirmationCode('CONF123ABC');

    expect(result).not.toBeNull();
    expect(result!.id).toBe(reservationResult[0].id);
    expect(result!.confirmation_code).toBe('CONF123ABC');
    expect(result!.customer_name).toBe('John Doe');
    expect(result!.customer_email).toBe('customer@test.com');
    expect(result!.party_size).toBe(4);
    expect(result!.status).toBe('confirmed');
    expect(result!.reservation_time).toBe('19:00:00');
    
    // Verify date conversions
    expect(result!.reservation_date).toBeInstanceOf(Date);
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
    expect(result!.reservation_date.toISOString().split('T')[0]).toBe('2024-06-15');
  });

  it('should handle case-sensitive confirmation codes', async () => {
    // Create prerequisite data
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test_uid_002',
        email: 'customer2@test.com',
        role: 'customer',
        first_name: 'Jane',
        last_name: 'Smith',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant 2',
        email: 'restaurant2@test.com',
        phone: '+1234567891',
        address: '456 Oak St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { 'tuesday': '10:00-22:00' },
        max_party_size: 6,
        advance_booking_days: 45,
        booking_window_hours: 3
      })
      .returning()
      .execute();

    const customerProfileResult = await db.insert(customerProfilesTable)
      .values({
        user_id: userResult[0].id,
        tenant_id: restaurantResult[0].id,
        vip_status: true
      })
      .returning()
      .execute();

    await db.insert(reservationsTable)
      .values({
        tenant_id: restaurantResult[0].id,
        customer_id: customerProfileResult[0].id,
        reservation_date: '2024-07-20',
        reservation_time: '20:30',
        party_size: 2,
        status: 'pending',
        customer_name: 'Jane Smith',
        customer_email: 'customer2@test.com',
        customer_phone: '+1234567891',
        confirmation_code: 'AbC123XyZ'
      })
      .returning()
      .execute();

    // Test exact case match
    const validResult = await getReservationByConfirmationCode('AbC123XyZ');
    expect(validResult).not.toBeNull();
    expect(validResult!.customer_name).toBe('Jane Smith');

    // Test different case should not match
    const invalidResult = await getReservationByConfirmationCode('abc123xyz');
    expect(invalidResult).toBeNull();

    const invalidResult2 = await getReservationByConfirmationCode('ABC123XYZ');
    expect(invalidResult2).toBeNull();
  });

  it('should return complete reservation data with all fields', async () => {
    // Create prerequisite data
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test_uid_003',
        email: 'customer3@test.com',
        role: 'customer',
        first_name: 'Bob',
        last_name: 'Johnson',
        preferred_language: 'it'
      })
      .returning()
      .execute();

    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Complete Test Restaurant',
        email: 'complete@test.com',
        phone: '+1234567892',
        address: '789 Pine St',
        city: 'Complete City',
        country: 'Complete Country',
        timezone: 'Europe/Rome',
        opening_hours: { 'wednesday': '11:00-23:00' },
        max_party_size: 10,
        advance_booking_days: 60,
        booking_window_hours: 1
      })
      .returning()
      .execute();

    const customerProfileResult = await db.insert(customerProfilesTable)
      .values({
        user_id: userResult[0].id,
        tenant_id: restaurantResult[0].id,
        notes: 'VIP customer',
        preferences: { dietary: 'vegetarian', seating: 'window' },
        vip_status: true
      })
      .returning()
      .execute();

    const createdByResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'staff_uid_001',
        email: 'staff@test.com',
        role: 'staff',
        tenant_id: restaurantResult[0].id,
        first_name: 'Staff',
        last_name: 'Member',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const fullReservation = {
      tenant_id: restaurantResult[0].id,
      customer_id: customerProfileResult[0].id,
      reservation_date: '2024-08-25',
      reservation_time: '18:45',
      party_size: 6,
      status: 'completed' as const,
      customer_name: 'Bob Johnson',
      customer_email: 'customer3@test.com',
      customer_phone: '+1234567892',
      special_requests: 'Window table, vegetarian menu',
      internal_notes: 'Regular customer, prefers quiet area',
      table_number: 'T12',
      confirmation_code: 'FULL789TEST',
      created_by: createdByResult[0].id
    };

    await db.insert(reservationsTable)
      .values(fullReservation)
      .returning()
      .execute();

    const result = await getReservationByConfirmationCode('FULL789TEST');

    expect(result).not.toBeNull();
    expect(result!.tenant_id).toBe(restaurantResult[0].id);
    expect(result!.customer_id).toBe(customerProfileResult[0].id);
    expect(result!.reservation_time).toBe('18:45:00');
    expect(result!.party_size).toBe(6);
    expect(result!.status).toBe('completed');
    expect(result!.customer_name).toBe('Bob Johnson');
    expect(result!.customer_email).toBe('customer3@test.com');
    expect(result!.customer_phone).toBe('+1234567892');
    expect(result!.special_requests).toBe('Window table, vegetarian menu');
    expect(result!.internal_notes).toBe('Regular customer, prefers quiet area');
    expect(result!.table_number).toBe('T12');
    expect(result!.confirmation_code).toBe('FULL789TEST');
    expect(result!.created_by).toBe(createdByResult[0].id);
  });
});