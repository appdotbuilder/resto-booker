import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable, customerProfilesTable, reservationsTable } from '../db/schema';
import { cancelReservation } from '../handlers/cancel_reservation';
import { eq } from 'drizzle-orm';

describe('cancelReservation', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Test data setup helpers
  const createTestRestaurant = async () => {
    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'restaurant@example.com',
        phone: '555-0100',
        address: '123 Test St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'America/New_York',
        opening_hours: { monday: '09:00-22:00' },
        booking_policies: { cancellation: '24h notice required' },
        max_party_size: 8,
        advance_booking_days: 30,
        booking_window_hours: 2
      })
      .returning()
      .execute();

    return restaurantResult[0];
  };

  const createTestCustomerUser = async (tenantId: number) => {
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'customer-uid-123',
        email: 'customer@example.com',
        role: 'customer',
        tenant_id: tenantId,
        first_name: 'John',
        last_name: 'Doe',
        phone: '555-0123',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    return userResult[0];
  };

  const createTestStaffUser = async (tenantId: number) => {
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'staff-uid-123',
        email: 'staff@example.com',
        role: 'staff',
        tenant_id: tenantId,
        first_name: 'Jane',
        last_name: 'Staff',
        phone: '555-0124',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    return userResult[0];
  };

  const createTestAdminUser = async () => {
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'admin-uid-123',
        email: 'admin@example.com',
        role: 'admin',
        tenant_id: null,
        first_name: 'Admin',
        last_name: 'User',
        phone: '555-0125',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    return userResult[0];
  };

  const createTestCustomerProfile = async (userId: number, tenantId: number) => {
    const profileResult = await db.insert(customerProfilesTable)
      .values({
        user_id: userId,
        tenant_id: tenantId,
        notes: 'Test customer',
        preferences: { dietary: 'vegetarian' },
        vip_status: false
      })
      .returning()
      .execute();

    return profileResult[0];
  };

  const createTestReservation = async (tenantId: number, customerId: number, status: 'pending' | 'confirmed' | 'cancelled' = 'confirmed') => {
    const reservationResult = await db.insert(reservationsTable)
      .values({
        tenant_id: tenantId,
        customer_id: customerId,
        reservation_date: '2024-12-25', // Use string format for date field
        reservation_time: '19:00',
        party_size: 4,
        status: status,
        customer_name: 'John Doe',
        customer_email: 'customer@example.com',
        customer_phone: '555-0123',
        special_requests: 'Window table preferred',
        confirmation_code: 'TEST123456'
      })
      .returning()
      .execute();

    return reservationResult[0];
  };

  it('should cancel a reservation successfully without userId', async () => {
    const restaurant = await createTestRestaurant();
    const user = await createTestCustomerUser(restaurant.id);
    const customerProfile = await createTestCustomerProfile(user.id, restaurant.id);
    const reservation = await createTestReservation(restaurant.id, customerProfile.id);

    const result = await cancelReservation(reservation.id);

    expect(result.id).toEqual(reservation.id);
    expect(result.status).toEqual('cancelled');
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at > reservation.updated_at).toBe(true);

    // Verify reservation was updated in database
    const updatedReservation = await db.select()
      .from(reservationsTable)
      .where(eq(reservationsTable.id, reservation.id))
      .execute();

    expect(updatedReservation[0].status).toEqual('cancelled');
  });

  it('should allow customer to cancel their own reservation', async () => {
    const restaurant = await createTestRestaurant();
    const user = await createTestCustomerUser(restaurant.id);
    const customerProfile = await createTestCustomerProfile(user.id, restaurant.id);
    const reservation = await createTestReservation(restaurant.id, customerProfile.id);

    const result = await cancelReservation(reservation.id, user.id);

    expect(result.status).toEqual('cancelled');
    expect(result.id).toEqual(reservation.id);
  });

  it('should allow staff to cancel reservations in their tenant', async () => {
    const restaurant = await createTestRestaurant();
    const customerUser = await createTestCustomerUser(restaurant.id);
    const staffUser = await createTestStaffUser(restaurant.id);
    const customerProfile = await createTestCustomerProfile(customerUser.id, restaurant.id);
    const reservation = await createTestReservation(restaurant.id, customerProfile.id);

    const result = await cancelReservation(reservation.id, staffUser.id);

    expect(result.status).toEqual('cancelled');
    expect(result.id).toEqual(reservation.id);
  });

  it('should allow admin to cancel any reservation', async () => {
    const restaurant = await createTestRestaurant();
    const customerUser = await createTestCustomerUser(restaurant.id);
    const adminUser = await createTestAdminUser();
    const customerProfile = await createTestCustomerProfile(customerUser.id, restaurant.id);
    const reservation = await createTestReservation(restaurant.id, customerProfile.id);

    const result = await cancelReservation(reservation.id, adminUser.id);

    expect(result.status).toEqual('cancelled');
    expect(result.id).toEqual(reservation.id);
  });

  it('should throw error for non-existent reservation', async () => {
    await expect(cancelReservation(999)).rejects.toThrow(/reservation not found/i);
  });

  it('should throw error if reservation is already cancelled', async () => {
    const restaurant = await createTestRestaurant();
    const user = await createTestCustomerUser(restaurant.id);
    const customerProfile = await createTestCustomerProfile(user.id, restaurant.id);
    const reservation = await createTestReservation(restaurant.id, customerProfile.id, 'cancelled');

    await expect(cancelReservation(reservation.id))
      .rejects.toThrow(/reservation is already cancelled/i);
  });

  it('should throw error for invalid user', async () => {
    const restaurant = await createTestRestaurant();
    const user = await createTestCustomerUser(restaurant.id);
    const customerProfile = await createTestCustomerProfile(user.id, restaurant.id);
    const reservation = await createTestReservation(restaurant.id, customerProfile.id);

    await expect(cancelReservation(reservation.id, 999))
      .rejects.toThrow(/invalid user/i);
  });

  it('should deny permission for customer trying to cancel another customer\'s reservation', async () => {
    const restaurant = await createTestRestaurant();
    
    // Create first customer and their reservation
    const customer1 = await createTestCustomerUser(restaurant.id);
    const customer1Profile = await createTestCustomerProfile(customer1.id, restaurant.id);
    const reservation = await createTestReservation(restaurant.id, customer1Profile.id);

    // Create second customer who tries to cancel first customer's reservation
    const customer2Result = await db.insert(usersTable)
      .values({
        firebase_uid: 'customer2-uid-123',
        email: 'customer2@example.com',
        role: 'customer',
        tenant_id: restaurant.id,
        first_name: 'Jane',
        last_name: 'Smith',
        phone: '555-0126',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const customer2 = customer2Result[0];

    await expect(cancelReservation(reservation.id, customer2.id))
      .rejects.toThrow(/permission denied/i);
  });

  it('should deny permission for staff from different tenant', async () => {
    const restaurant1 = await createTestRestaurant();
    
    // Create second restaurant
    const restaurant2Result = await db.insert(restaurantsTable)
      .values({
        name: 'Other Restaurant',
        email: 'other@example.com',
        phone: '555-0200',
        address: '456 Other St',
        city: 'Other City',
        country: 'Other Country',
        timezone: 'America/New_York',
        opening_hours: { monday: '10:00-23:00' },
        booking_policies: { cancellation: '12h notice required' },
        max_party_size: 6,
        advance_booking_days: 14,
        booking_window_hours: 1
      })
      .returning()
      .execute();

    const restaurant2 = restaurant2Result[0];

    // Customer and reservation at restaurant1
    const customer = await createTestCustomerUser(restaurant1.id);
    const customerProfile = await createTestCustomerProfile(customer.id, restaurant1.id);
    const reservation = await createTestReservation(restaurant1.id, customerProfile.id);

    // Staff user at restaurant2 (different tenant)
    const staffUser = await createTestStaffUser(restaurant2.id);

    await expect(cancelReservation(reservation.id, staffUser.id))
      .rejects.toThrow(/permission denied/i);
  });

  it('should preserve all reservation data except status and updated_at', async () => {
    const restaurant = await createTestRestaurant();
    const user = await createTestCustomerUser(restaurant.id);
    const customerProfile = await createTestCustomerProfile(user.id, restaurant.id);
    const reservation = await createTestReservation(restaurant.id, customerProfile.id);

    const result = await cancelReservation(reservation.id);

    // Verify all fields are preserved except status and updated_at
    expect(result.id).toEqual(reservation.id);
    expect(result.tenant_id).toEqual(reservation.tenant_id);
    expect(result.customer_id).toEqual(reservation.customer_id);
    expect(result.reservation_date).toEqual(new Date(reservation.reservation_date));
    expect(result.reservation_time).toEqual(reservation.reservation_time);
    expect(result.party_size).toEqual(reservation.party_size);
    expect(result.customer_name).toEqual(reservation.customer_name);
    expect(result.customer_email).toEqual(reservation.customer_email);
    expect(result.customer_phone).toEqual(reservation.customer_phone);
    expect(result.special_requests).toEqual(reservation.special_requests);
    expect(result.confirmation_code).toEqual(reservation.confirmation_code);
    expect(result.created_at).toEqual(new Date(reservation.created_at));
    
    // These should be changed
    expect(result.status).toEqual('cancelled');
    expect(result.updated_at > reservation.updated_at).toBe(true);
  });
});