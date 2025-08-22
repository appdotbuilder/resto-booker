import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable, customerProfilesTable } from '../db/schema';
import { type CreateCustomerProfileInput, createCustomerProfileInputSchema } from '../schema';
import { createCustomerProfile } from '../handlers/create_customer_profile';
import { eq, and } from 'drizzle-orm';

// Test data setup
const createTestUser = async () => {
  const result = await db.insert(usersTable)
    .values({
      firebase_uid: 'test-firebase-uid',
      email: 'customer@test.com',
      role: 'customer',
      first_name: 'John',
      last_name: 'Doe',
      phone: '+1234567890',
      preferred_language: 'en'
    })
    .returning()
    .execute();
  
  return result[0];
};

const createTestRestaurant = async () => {
  const result = await db.insert(restaurantsTable)
    .values({
      name: 'Test Restaurant',
      email: 'restaurant@test.com',
      phone: '+1234567890',
      address: '123 Test St',
      city: 'Test City',
      country: 'Test Country',
      timezone: 'UTC',
      opening_hours: { monday: '09:00-22:00', tuesday: '09:00-22:00' },
      booking_policies: { cancellation: '24 hours notice required' },
      max_party_size: 8,
      advance_booking_days: 30,
      booking_window_hours: 2
    })
    .returning()
    .execute();
  
  return result[0];
};

describe('createCustomerProfile', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a customer profile with minimal data', async () => {
    // Create prerequisite data
    const user = await createTestUser();
    const restaurant = await createTestRestaurant();

    // Test input with only required fields - Zod should apply defaults
    const rawInput = {
      user_id: user.id,
      tenant_id: restaurant.id
      // vip_status is omitted to test Zod default behavior  
    };
    
    // Parse the input to apply Zod defaults
    const testInput = createCustomerProfileInputSchema.parse(rawInput);

    const result = await createCustomerProfile(testInput);

    // Basic field validation
    expect(result.id).toBeDefined();
    expect(result.user_id).toEqual(user.id);
    expect(result.tenant_id).toEqual(restaurant.id);
    expect(result.notes).toBeNull();
    expect(result.preferences).toBeNull();
    expect(result.total_reservations).toEqual(0);
    expect(result.no_show_count).toEqual(0);
    expect(result.vip_status).toEqual(false); // Default value applied by Zod
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a customer profile with full data', async () => {
    // Create prerequisite data
    const user = await createTestUser();
    const restaurant = await createTestRestaurant();

    const testInput: CreateCustomerProfileInput = {
      user_id: user.id,
      tenant_id: restaurant.id,
      notes: 'Prefers window tables',
      preferences: { 
        dietary: 'vegetarian',
        seating: 'window'
      },
      vip_status: true
    };

    const result = await createCustomerProfile(testInput);

    // Validate all fields
    expect(result.id).toBeDefined();
    expect(result.user_id).toEqual(user.id);
    expect(result.tenant_id).toEqual(restaurant.id);
    expect(result.notes).toEqual('Prefers window tables');
    expect(result.preferences).toEqual({ 
      dietary: 'vegetarian',
      seating: 'window'
    });
    expect(result.total_reservations).toEqual(0);
    expect(result.no_show_count).toEqual(0);
    expect(result.vip_status).toEqual(true);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save customer profile to database', async () => {
    // Create prerequisite data
    const user = await createTestUser();
    const restaurant = await createTestRestaurant();

    const testInput: CreateCustomerProfileInput = {
      user_id: user.id,
      tenant_id: restaurant.id,
      notes: 'Test customer notes',
      preferences: { allergies: 'nuts' },
      vip_status: true
    };

    const result = await createCustomerProfile(testInput);

    // Query database to verify the record was saved
    const profiles = await db.select()
      .from(customerProfilesTable)
      .where(eq(customerProfilesTable.id, result.id))
      .execute();

    expect(profiles).toHaveLength(1);
    const savedProfile = profiles[0];
    expect(savedProfile.user_id).toEqual(user.id);
    expect(savedProfile.tenant_id).toEqual(restaurant.id);
    expect(savedProfile.notes).toEqual('Test customer notes');
    expect(savedProfile.preferences).toEqual({ allergies: 'nuts' });
    expect(savedProfile.vip_status).toEqual(true);
    expect(savedProfile.created_at).toBeInstanceOf(Date);
    expect(savedProfile.updated_at).toBeInstanceOf(Date);
  });

  it('should throw error when user does not exist', async () => {
    const restaurant = await createTestRestaurant();

    const testInput: CreateCustomerProfileInput = {
      user_id: 99999, // Non-existent user ID
      tenant_id: restaurant.id,
      vip_status: false
    };

    await expect(createCustomerProfile(testInput))
      .rejects.toThrow(/User with id 99999 does not exist/i);
  });

  it('should throw error when restaurant does not exist', async () => {
    const user = await createTestUser();

    const testInput: CreateCustomerProfileInput = {
      user_id: user.id,
      tenant_id: 99999, // Non-existent restaurant ID
      vip_status: false
    };

    await expect(createCustomerProfile(testInput))
      .rejects.toThrow(/Restaurant with id 99999 does not exist/i);
  });

  it('should throw error when customer profile already exists for user and tenant', async () => {
    // Create prerequisite data
    const user = await createTestUser();
    const restaurant = await createTestRestaurant();

    const testInput: CreateCustomerProfileInput = {
      user_id: user.id,
      tenant_id: restaurant.id,
      vip_status: false
    };

    // Create first customer profile
    await createCustomerProfile(testInput);

    // Attempt to create duplicate should throw error
    await expect(createCustomerProfile(testInput))
      .rejects.toThrow(/Customer profile already exists for user \d+ at restaurant \d+/i);
  });

  it('should allow same user to have profiles at different restaurants', async () => {
    // Create prerequisite data
    const user = await createTestUser();
    const restaurant1 = await createTestRestaurant();
    
    // Create second restaurant
    const restaurant2 = await db.insert(restaurantsTable)
      .values({
        name: 'Second Restaurant',
        email: 'restaurant2@test.com',
        phone: '+1234567891',
        address: '456 Test Ave',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { monday: '10:00-23:00' },
        booking_policies: { cancellation: '48 hours notice' },
        max_party_size: 10,
        advance_booking_days: 60,
        booking_window_hours: 4
      })
      .returning()
      .execute();

    const profile1Input: CreateCustomerProfileInput = {
      user_id: user.id,
      tenant_id: restaurant1.id,
      notes: 'Profile at restaurant 1',
      vip_status: false
    };

    const profile2Input: CreateCustomerProfileInput = {
      user_id: user.id,
      tenant_id: restaurant2[0].id,
      notes: 'Profile at restaurant 2',
      vip_status: false
    };

    // Both should succeed
    const result1 = await createCustomerProfile(profile1Input);
    const result2 = await createCustomerProfile(profile2Input);

    expect(result1.tenant_id).toEqual(restaurant1.id);
    expect(result1.notes).toEqual('Profile at restaurant 1');
    expect(result2.tenant_id).toEqual(restaurant2[0].id);
    expect(result2.notes).toEqual('Profile at restaurant 2');

    // Verify both profiles exist in database
    const allProfiles = await db.select()
      .from(customerProfilesTable)
      .where(eq(customerProfilesTable.user_id, user.id))
      .execute();

    expect(allProfiles).toHaveLength(2);
  });

  it('should handle JSON preferences correctly', async () => {
    const user = await createTestUser();
    const restaurant = await createTestRestaurant();

    const complexPreferences = {
      dietary: 'vegetarian,gluten-free', // Store as comma-separated string
      seating: 'outdoor',
      temperature: 'warm',
      music_volume: 'low',
      music_genre: 'jazz',
      contact_sms: 'true',
      contact_email: 'false'
    };

    const testInput: CreateCustomerProfileInput = {
      user_id: user.id,
      tenant_id: restaurant.id,
      preferences: complexPreferences,
      vip_status: false
    };

    const result = await createCustomerProfile(testInput);

    expect(result.preferences).toEqual(complexPreferences);

    // Verify JSON is stored and retrieved correctly from database
    const savedProfile = await db.select()
      .from(customerProfilesTable)
      .where(eq(customerProfilesTable.id, result.id))
      .execute();

    expect(savedProfile[0].preferences).toEqual(complexPreferences);
  });
});