import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { restaurantsTable } from '../db/schema';
import { type UpdateRestaurantInput } from '../schema';
import { updateRestaurant } from '../handlers/update_restaurant';
import { eq } from 'drizzle-orm';

describe('updateRestaurant', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testRestaurantId: number;

  beforeEach(async () => {
    // Create a test restaurant for each test
    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Original Restaurant',
        description: 'Original description',
        email: 'original@restaurant.com',
        phone: '555-0100',
        address: 'Original Address',
        city: 'Original City',
        country: 'Original Country',
        timezone: 'UTC',
        opening_hours: { monday: '9:00-17:00', tuesday: '9:00-17:00' },
        booking_policies: { cancellation: '24 hours notice required' },
        max_party_size: 6,
        advance_booking_days: 14,
        booking_window_hours: 1
      })
      .returning()
      .execute();

    testRestaurantId = restaurantResult[0].id;
  });

  it('should update restaurant basic information', async () => {
    const updateInput: UpdateRestaurantInput = {
      id: testRestaurantId,
      name: 'Updated Restaurant Name',
      description: 'Updated description',
      email: 'updated@restaurant.com',
      phone: '555-0200'
    };

    const result = await updateRestaurant(updateInput);

    expect(result.id).toEqual(testRestaurantId);
    expect(result.name).toEqual('Updated Restaurant Name');
    expect(result.description).toEqual('Updated description');
    expect(result.email).toEqual('updated@restaurant.com');
    expect(result.phone).toEqual('555-0200');
    // Verify unchanged fields remain the same
    expect(result.address).toEqual('Original Address');
    expect(result.city).toEqual('Original City');
    expect(result.max_party_size).toEqual(6);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update restaurant location and contact info', async () => {
    const updateInput: UpdateRestaurantInput = {
      id: testRestaurantId,
      address: 'New Address 123',
      city: 'New City',
      country: 'New Country',
      timezone: 'Europe/Rome'
    };

    const result = await updateRestaurant(updateInput);

    expect(result.address).toEqual('New Address 123');
    expect(result.city).toEqual('New City');
    expect(result.country).toEqual('New Country');
    expect(result.timezone).toEqual('Europe/Rome');
    // Verify unchanged fields remain the same
    expect(result.name).toEqual('Original Restaurant');
    expect(result.email).toEqual('original@restaurant.com');
  });

  it('should update restaurant policies and settings', async () => {
    const newOpeningHours = {
      monday: '8:00-22:00',
      tuesday: '8:00-22:00',
      wednesday: '8:00-22:00',
      thursday: '8:00-22:00',
      friday: '8:00-23:00',
      saturday: '8:00-23:00',
      sunday: 'closed'
    };

    const newBookingPolicies = {
      cancellation: '48 hours notice required',
      deposit: 'Required for parties of 6+',
      children: 'Children welcome until 20:00'
    };

    const updateInput: UpdateRestaurantInput = {
      id: testRestaurantId,
      opening_hours: newOpeningHours,
      booking_policies: newBookingPolicies,
      max_party_size: 10,
      advance_booking_days: 60,
      booking_window_hours: 3
    };

    const result = await updateRestaurant(updateInput);

    expect(result.opening_hours).toEqual(newOpeningHours);
    expect(result.booking_policies).toEqual(newBookingPolicies);
    expect(result.max_party_size).toEqual(10);
    expect(result.advance_booking_days).toEqual(60);
    expect(result.booking_window_hours).toEqual(3);
  });

  it('should update restaurant active status', async () => {
    const updateInput: UpdateRestaurantInput = {
      id: testRestaurantId,
      is_active: false
    };

    const result = await updateRestaurant(updateInput);

    expect(result.is_active).toEqual(false);
    // Verify other fields remain unchanged
    expect(result.name).toEqual('Original Restaurant');
    expect(result.email).toEqual('original@restaurant.com');
  });

  it('should handle nullable fields correctly', async () => {
    const updateInput: UpdateRestaurantInput = {
      id: testRestaurantId,
      description: null
    };

    const result = await updateRestaurant(updateInput);

    expect(result.description).toBeNull();
    // Verify other fields remain unchanged
    expect(result.name).toEqual('Original Restaurant');
    expect(result.email).toEqual('original@restaurant.com');
  });

  it('should handle clearing booking policies', async () => {
    const updateInput: UpdateRestaurantInput = {
      id: testRestaurantId,
      booking_policies: {}
    };

    const result = await updateRestaurant(updateInput);

    expect(result.booking_policies).toEqual({});
    // Verify other fields remain unchanged
    expect(result.name).toEqual('Original Restaurant');
    expect(result.email).toEqual('original@restaurant.com');
  });

  it('should update only specified fields', async () => {
    const updateInput: UpdateRestaurantInput = {
      id: testRestaurantId,
      name: 'Only Name Changed'
    };

    const result = await updateRestaurant(updateInput);

    expect(result.name).toEqual('Only Name Changed');
    // Verify all other fields remain unchanged
    expect(result.description).toEqual('Original description');
    expect(result.email).toEqual('original@restaurant.com');
    expect(result.phone).toEqual('555-0100');
    expect(result.address).toEqual('Original Address');
    expect(result.max_party_size).toEqual(6);
    expect(result.advance_booking_days).toEqual(14);
  });

  it('should save changes to database', async () => {
    const updateInput: UpdateRestaurantInput = {
      id: testRestaurantId,
      name: 'Database Test Restaurant',
      email: 'dbtest@restaurant.com',
      max_party_size: 12
    };

    await updateRestaurant(updateInput);

    // Verify changes are persisted in database
    const restaurants = await db.select()
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, testRestaurantId))
      .execute();

    expect(restaurants).toHaveLength(1);
    expect(restaurants[0].name).toEqual('Database Test Restaurant');
    expect(restaurants[0].email).toEqual('dbtest@restaurant.com');
    expect(restaurants[0].max_party_size).toEqual(12);
    expect(restaurants[0].updated_at).toBeInstanceOf(Date);
  });

  it('should update the updated_at timestamp', async () => {
    // Get original timestamp
    const originalRestaurant = await db.select()
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, testRestaurantId))
      .execute();
    
    const originalTimestamp = originalRestaurant[0].updated_at;

    // Wait a moment to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 10));

    const updateInput: UpdateRestaurantInput = {
      id: testRestaurantId,
      name: 'Timestamp Test Restaurant'
    };

    const result = await updateRestaurant(updateInput);

    expect(result.updated_at.getTime()).toBeGreaterThan(originalTimestamp.getTime());
  });

  it('should throw error for non-existent restaurant', async () => {
    const updateInput: UpdateRestaurantInput = {
      id: 99999,
      name: 'Non-existent Restaurant'
    };

    await expect(updateRestaurant(updateInput)).rejects.toThrow(/Restaurant with id 99999 not found/i);
  });

  it('should handle complex JSON updates', async () => {
    const complexOpeningHours = {
      monday: '9:00-17:00',
      tuesday: '9:00-17:00',
      wednesday: '9:00-17:00',
      thursday: '9:00-17:00',
      friday: '9:00-21:00',
      saturday: '10:00-21:00',
      sunday: '10:00-16:00',
      holidays: 'closed',
      special_events: 'by appointment'
    };

    const complexPolicies = {
      cancellation: '24 hours notice',
      deposit: 'Required for parties of 8+',
      children: 'Welcome until 19:00',
      pets: 'Service animals only',
      dress_code: 'Smart casual',
      special_dietary: 'Please inform when booking'
    };

    const updateInput: UpdateRestaurantInput = {
      id: testRestaurantId,
      opening_hours: complexOpeningHours,
      booking_policies: complexPolicies
    };

    const result = await updateRestaurant(updateInput);

    expect(result.opening_hours).toEqual(complexOpeningHours);
    expect(result.booking_policies).toEqual(complexPolicies);
  });
});