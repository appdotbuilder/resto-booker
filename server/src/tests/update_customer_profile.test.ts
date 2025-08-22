import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable, customerProfilesTable } from '../db/schema';
import { type UpdateCustomerProfileInput, type CreateUserInput, type CreateRestaurantInput, type CreateCustomerProfileInput } from '../schema';
import { updateCustomerProfile } from '../handlers/update_customer_profile';
import { eq } from 'drizzle-orm';

describe('updateCustomerProfile', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create test user
  const createTestUser = async (): Promise<number> => {
    const userInput: CreateUserInput = {
      firebase_uid: 'test-firebase-uid',
      email: 'test@example.com',
      role: 'customer',
      first_name: 'John',
      last_name: 'Doe',
      phone: '+1234567890',
      preferred_language: 'en'
    };

    const result = await db.insert(usersTable)
      .values({
        firebase_uid: userInput.firebase_uid,
        email: userInput.email,
        role: userInput.role,
        tenant_id: userInput.tenant_id || null,
        first_name: userInput.first_name,
        last_name: userInput.last_name,
        phone: userInput.phone || null,
        preferred_language: userInput.preferred_language
      })
      .returning()
      .execute();

    return result[0].id;
  };

  // Helper function to create test restaurant
  const createTestRestaurant = async (): Promise<number> => {
    const restaurantInput: CreateRestaurantInput = {
      name: 'Test Restaurant',
      description: 'A test restaurant',
      email: 'restaurant@example.com',
      phone: '+1234567890',
      address: '123 Main St',
      city: 'Test City',
      country: 'Test Country',
      timezone: 'America/New_York',
      opening_hours: { 'monday': '9:00-22:00', 'tuesday': '9:00-22:00' },
      booking_policies: { 'cancellation': '24 hours notice required' },
      max_party_size: 8,
      advance_booking_days: 30,
      booking_window_hours: 2
    };

    const result = await db.insert(restaurantsTable)
      .values({
        name: restaurantInput.name,
        description: restaurantInput.description || null,
        email: restaurantInput.email,
        phone: restaurantInput.phone,
        address: restaurantInput.address,
        city: restaurantInput.city,
        country: restaurantInput.country,
        timezone: restaurantInput.timezone,
        opening_hours: restaurantInput.opening_hours,
        booking_policies: restaurantInput.booking_policies || null,
        max_party_size: restaurantInput.max_party_size,
        advance_booking_days: restaurantInput.advance_booking_days,
        booking_window_hours: restaurantInput.booking_window_hours
      })
      .returning()
      .execute();

    return result[0].id;
  };

  // Helper function to create test customer profile
  const createTestCustomerProfile = async (userId: number, tenantId: number): Promise<number> => {
    const profileInput: CreateCustomerProfileInput = {
      user_id: userId,
      tenant_id: tenantId,
      notes: 'Original notes',
      preferences: { 'dietary': 'vegetarian', 'seating': 'window' },
      vip_status: false
    };

    const result = await db.insert(customerProfilesTable)
      .values({
        user_id: profileInput.user_id,
        tenant_id: profileInput.tenant_id,
        notes: profileInput.notes || null,
        preferences: profileInput.preferences || null,
        vip_status: profileInput.vip_status
      })
      .returning()
      .execute();

    return result[0].id;
  };

  it('should update customer profile with all fields', async () => {
    // Create prerequisite data
    const userId = await createTestUser();
    const tenantId = await createTestRestaurant();
    const profileId = await createTestCustomerProfile(userId, tenantId);

    const updateInput: UpdateCustomerProfileInput = {
      id: profileId,
      notes: 'Updated notes about the customer',
      preferences: { 'dietary': 'vegan', 'seating': 'booth', 'allergies': 'nuts' },
      vip_status: true
    };

    const result = await updateCustomerProfile(updateInput);

    // Verify the result
    expect(result.id).toEqual(profileId);
    expect(result.user_id).toEqual(userId);
    expect(result.tenant_id).toEqual(tenantId);
    expect(result.notes).toEqual('Updated notes about the customer');
    expect(result.preferences).toEqual({ 'dietary': 'vegan', 'seating': 'booth', 'allergies': 'nuts' });
    expect(result.vip_status).toEqual(true);
    expect(result.total_reservations).toEqual(0);
    expect(result.no_show_count).toEqual(0);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update only provided fields', async () => {
    // Create prerequisite data
    const userId = await createTestUser();
    const tenantId = await createTestRestaurant();
    const profileId = await createTestCustomerProfile(userId, tenantId);

    // Update only notes
    const updateInput: UpdateCustomerProfileInput = {
      id: profileId,
      notes: 'Only notes updated'
    };

    const result = await updateCustomerProfile(updateInput);

    // Verify only notes changed
    expect(result.notes).toEqual('Only notes updated');
    expect(result.preferences).toEqual({ 'dietary': 'vegetarian', 'seating': 'window' }); // Original value
    expect(result.vip_status).toEqual(false); // Original value
  });

  it('should handle null values for nullable fields', async () => {
    // Create prerequisite data
    const userId = await createTestUser();
    const tenantId = await createTestRestaurant();
    const profileId = await createTestCustomerProfile(userId, tenantId);

    const updateInput: UpdateCustomerProfileInput = {
      id: profileId,
      notes: null,
      preferences: null
    };

    const result = await updateCustomerProfile(updateInput);

    expect(result.notes).toBeNull();
    expect(result.preferences).toBeNull();
    expect(result.vip_status).toEqual(false); // Original value unchanged
  });

  it('should update VIP status independently', async () => {
    // Create prerequisite data
    const userId = await createTestUser();
    const tenantId = await createTestRestaurant();
    const profileId = await createTestCustomerProfile(userId, tenantId);

    const updateInput: UpdateCustomerProfileInput = {
      id: profileId,
      vip_status: true
    };

    const result = await updateCustomerProfile(updateInput);

    expect(result.vip_status).toEqual(true);
    expect(result.notes).toEqual('Original notes'); // Original value unchanged
    expect(result.preferences).toEqual({ 'dietary': 'vegetarian', 'seating': 'window' }); // Original value unchanged
  });

  it('should save changes to database', async () => {
    // Create prerequisite data
    const userId = await createTestUser();
    const tenantId = await createTestRestaurant();
    const profileId = await createTestCustomerProfile(userId, tenantId);

    const updateInput: UpdateCustomerProfileInput = {
      id: profileId,
      notes: 'Database verification test',
      vip_status: true
    };

    await updateCustomerProfile(updateInput);

    // Query database directly to verify changes
    const profiles = await db.select()
      .from(customerProfilesTable)
      .where(eq(customerProfilesTable.id, profileId))
      .execute();

    expect(profiles).toHaveLength(1);
    expect(profiles[0].notes).toEqual('Database verification test');
    expect(profiles[0].vip_status).toEqual(true);
    expect(profiles[0].updated_at).toBeInstanceOf(Date);
  });

  it('should update updated_at timestamp', async () => {
    // Create prerequisite data
    const userId = await createTestUser();
    const tenantId = await createTestRestaurant();
    const profileId = await createTestCustomerProfile(userId, tenantId);

    // Get original timestamp
    const originalProfile = await db.select()
      .from(customerProfilesTable)
      .where(eq(customerProfilesTable.id, profileId))
      .execute();

    const originalUpdatedAt = originalProfile[0].updated_at;

    // Small delay to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 10));

    const updateInput: UpdateCustomerProfileInput = {
      id: profileId,
      notes: 'Timestamp test'
    };

    const result = await updateCustomerProfile(updateInput);

    expect(result.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
  });

  it('should throw error for non-existent customer profile', async () => {
    const updateInput: UpdateCustomerProfileInput = {
      id: 999999, // Non-existent ID
      notes: 'This should fail'
    };

    await expect(updateCustomerProfile(updateInput)).rejects.toThrow(/Customer profile with id 999999 not found/i);
  });

  it('should handle multiple preferences fields', async () => {
    // Create prerequisite data
    const userId = await createTestUser();
    const tenantId = await createTestRestaurant();
    const profileId = await createTestCustomerProfile(userId, tenantId);

    const multiplePreferences = {
      dietary: 'gluten-free',
      allergies: 'nuts, shellfish',
      seating: 'quiet area',
      special_date: '2024-01-15',
      communication: 'email only',
      notes: 'prefers early reservations'
    };

    const updateInput: UpdateCustomerProfileInput = {
      id: profileId,
      preferences: multiplePreferences
    };

    const result = await updateCustomerProfile(updateInput);

    expect(result.preferences).toEqual(multiplePreferences);
    expect(result.preferences?.['dietary']).toEqual('gluten-free');
    expect(result.preferences?.['allergies']).toEqual('nuts, shellfish');
    expect(result.preferences?.['seating']).toEqual('quiet area');
  });
});