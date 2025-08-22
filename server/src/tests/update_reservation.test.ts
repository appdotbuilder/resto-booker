import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable, customerProfilesTable, reservationsTable } from '../db/schema';
import { type UpdateReservationInput } from '../schema';
import { updateReservation } from '../handlers/update_reservation';
import { eq } from 'drizzle-orm';

describe('updateReservation', () => {
  let testReservationId: number;

  beforeEach(async () => {
    await createDB();
    
    // Create test user directly
    const userResult = await db.insert(usersTable).values({
      firebase_uid: 'test_firebase_uid',
      email: 'customer@test.com',
      role: 'customer',
      first_name: 'John',
      last_name: 'Doe',
      phone: '555-0123',
      preferred_language: 'en'
    }).returning().execute();
    const testUserId = userResult[0].id;
    
    // Create test restaurant directly
    const restaurantResult = await db.insert(restaurantsTable).values({
      name: 'Test Restaurant',
      email: 'restaurant@test.com',
      phone: '555-0100',
      address: '123 Main St',
      city: 'Test City',
      country: 'Test Country',
      timezone: 'America/New_York',
      opening_hours: {
        monday: '9:00-22:00',
        tuesday: '9:00-22:00'
      },
      max_party_size: 8,
      advance_booking_days: 30,
      booking_window_hours: 2
    }).returning().execute();
    const testRestaurantId = restaurantResult[0].id;
    
    // Create test customer profile directly
    const customerResult = await db.insert(customerProfilesTable).values({
      user_id: testUserId,
      tenant_id: testRestaurantId,
      notes: 'Test customer',
      vip_status: false
    }).returning().execute();
    const testCustomerId = customerResult[0].id;
    
    // Create test reservation directly
    const reservationResult = await db.insert(reservationsTable).values({
      tenant_id: testRestaurantId,
      customer_id: testCustomerId,
      reservation_date: '2024-01-15', // Use string format for database
      reservation_time: '19:00:00', // Use full time format for database
      party_size: 4,
      status: 'pending',
      customer_name: 'John Doe',
      customer_email: 'customer@test.com',
      customer_phone: '555-0123',
      confirmation_code: 'TEST123'
    }).returning().execute();
    testReservationId = reservationResult[0].id;
  });

  afterEach(resetDB);

  it('should update basic reservation fields', async () => {
    const updateInput: UpdateReservationInput = {
      id: testReservationId,
      party_size: 6,
      customer_name: 'Jane Doe',
      customer_email: 'jane@test.com',
      customer_phone: '555-0456'
    };

    const result = await updateReservation(updateInput);

    expect(result.id).toEqual(testReservationId);
    expect(result.party_size).toEqual(6);
    expect(result.customer_name).toEqual('Jane Doe');
    expect(result.customer_email).toEqual('jane@test.com');
    expect(result.customer_phone).toEqual('555-0456');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update reservation date and time', async () => {
    const newDate = new Date('2024-01-20');
    const updateInput: UpdateReservationInput = {
      id: testReservationId,
      reservation_date: newDate,
      reservation_time: '20:30'
    };

    const result = await updateReservation(updateInput);

    expect(result.reservation_date).toEqual(newDate);
    expect(result.reservation_time).toEqual('20:30:00');
  });

  it('should update reservation status', async () => {
    const updateInput: UpdateReservationInput = {
      id: testReservationId,
      status: 'confirmed'
    };

    const result = await updateReservation(updateInput);

    expect(result.status).toEqual('confirmed');
  });

  it('should update optional fields to null', async () => {
    const updateInput: UpdateReservationInput = {
      id: testReservationId,
      special_requests: null,
      internal_notes: null,
      table_number: null
    };

    const result = await updateReservation(updateInput);

    expect(result.special_requests).toBeNull();
    expect(result.internal_notes).toBeNull();
    expect(result.table_number).toBeNull();
  });

  it('should update optional fields with values', async () => {
    const updateInput: UpdateReservationInput = {
      id: testReservationId,
      special_requests: 'Vegetarian menu please',
      internal_notes: 'VIP customer',
      table_number: 'T5'
    };

    const result = await updateReservation(updateInput);

    expect(result.special_requests).toEqual('Vegetarian menu please');
    expect(result.internal_notes).toEqual('VIP customer');
    expect(result.table_number).toEqual('T5');
  });

  it('should update multiple fields at once', async () => {
    const updateInput: UpdateReservationInput = {
      id: testReservationId,
      reservation_date: new Date('2024-02-01'),
      reservation_time: '18:00',
      party_size: 8,
      status: 'confirmed',
      customer_name: 'Updated Name',
      special_requests: 'Birthday celebration',
      table_number: 'T10'
    };

    const result = await updateReservation(updateInput);

    expect(result.reservation_date).toEqual(new Date('2024-02-01'));
    expect(result.reservation_time).toEqual('18:00:00');
    expect(result.party_size).toEqual(8);
    expect(result.status).toEqual('confirmed');
    expect(result.customer_name).toEqual('Updated Name');
    expect(result.special_requests).toEqual('Birthday celebration');
    expect(result.table_number).toEqual('T10');
  });

  it('should persist changes in database', async () => {
    const updateInput: UpdateReservationInput = {
      id: testReservationId,
      party_size: 10,
      status: 'confirmed',
      table_number: 'T15'
    };

    await updateReservation(updateInput);

    // Verify changes are persisted
    const reservations = await db.select()
      .from(reservationsTable)
      .where(eq(reservationsTable.id, testReservationId))
      .execute();

    expect(reservations).toHaveLength(1);
    expect(reservations[0].party_size).toEqual(10);
    expect(reservations[0].status).toEqual('confirmed');
    expect(reservations[0].table_number).toEqual('T15');
    expect(reservations[0].updated_at).toBeInstanceOf(Date);
  });

  it('should update only provided fields and leave others unchanged', async () => {
    const updateInput: UpdateReservationInput = {
      id: testReservationId,
      party_size: 3
    };

    const result = await updateReservation(updateInput);

    // Updated field
    expect(result.party_size).toEqual(3);
    
    // Unchanged fields should remain the same
    expect(result.customer_name).toEqual('John Doe');
    expect(result.customer_email).toEqual('customer@test.com');
    expect(result.customer_phone).toEqual('555-0123');
    expect(result.status).toEqual('pending');
    expect(result.reservation_date).toEqual(new Date('2024-01-15'));
    expect(result.reservation_time).toEqual('19:00:00');
  });

  it('should throw error for non-existent reservation', async () => {
    const updateInput: UpdateReservationInput = {
      id: 99999,
      party_size: 5
    };

    expect(updateReservation(updateInput)).rejects.toThrow(/Reservation with id 99999 not found/);
  });

  it('should handle all reservation status updates', async () => {
    const statuses = ['pending', 'confirmed', 'cancelled', 'completed', 'no_show'] as const;
    
    for (const status of statuses) {
      const updateInput: UpdateReservationInput = {
        id: testReservationId,
        status: status
      };

      const result = await updateReservation(updateInput);
      expect(result.status).toEqual(status);
    }
  });

  it('should handle time format validation implicitly', async () => {
    const validTimes = [
      { input: '09:00', expected: '09:00:00' },
      { input: '12:30', expected: '12:30:00' },
      { input: '23:59', expected: '23:59:00' }
    ];
    
    for (const timeTest of validTimes) {
      const updateInput: UpdateReservationInput = {
        id: testReservationId,
        reservation_time: timeTest.input
      };

      const result = await updateReservation(updateInput);
      expect(result.reservation_time).toEqual(timeTest.expected);
    }
  });
});