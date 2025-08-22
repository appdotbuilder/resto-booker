import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable, customerProfilesTable } from '../db/schema';
import { type Pagination } from '../schema';
import { getCustomerProfiles } from '../handlers/get_customer_profiles';

// Test data setup
const testRestaurant1 = {
  name: 'Test Restaurant 1',
  email: 'test1@restaurant.com',
  phone: '1234567890',
  address: '123 Test St',
  city: 'Test City',
  country: 'Test Country',
  timezone: 'America/New_York',
  opening_hours: { monday: '09:00-22:00', tuesday: '09:00-22:00' },
  booking_policies: { cancellation: '24 hours notice required' },
  max_party_size: 8,
  advance_booking_days: 30,
  booking_window_hours: 2
};

const testRestaurant2 = {
  name: 'Test Restaurant 2',
  email: 'test2@restaurant.com',
  phone: '0987654321',
  address: '456 Test Ave',
  city: 'Test City',
  country: 'Test Country',
  timezone: 'America/New_York',
  opening_hours: { monday: '10:00-23:00', tuesday: '10:00-23:00' },
  booking_policies: { cancellation: '12 hours notice required' },
  max_party_size: 10,
  advance_booking_days: 60,
  booking_window_hours: 1
};

const testUser1 = {
  firebase_uid: 'firebase_user_1',
  email: 'user1@test.com',
  role: 'customer' as const,
  first_name: 'John',
  last_name: 'Doe',
  phone: '1111111111',
  preferred_language: 'en' as const
};

const testUser2 = {
  firebase_uid: 'firebase_user_2',
  email: 'user2@test.com',
  role: 'customer' as const,
  first_name: 'Jane',
  last_name: 'Smith',
  phone: '2222222222',
  preferred_language: 'it' as const
};

const testUser3 = {
  firebase_uid: 'firebase_user_3',
  email: 'user3@test.com',
  role: 'customer' as const,
  first_name: 'Bob',
  last_name: 'Johnson',
  phone: '3333333333',
  preferred_language: 'en' as const
};

describe('getCustomerProfiles', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return customer profiles for specific tenant', async () => {
    // Create restaurants
    const [restaurant1] = await db.insert(restaurantsTable)
      .values(testRestaurant1)
      .returning()
      .execute();

    const [restaurant2] = await db.insert(restaurantsTable)
      .values(testRestaurant2)
      .returning()
      .execute();

    // Create users
    const [user1] = await db.insert(usersTable)
      .values({ ...testUser1, tenant_id: restaurant1.id })
      .returning()
      .execute();

    const [user2] = await db.insert(usersTable)
      .values({ ...testUser2, tenant_id: restaurant1.id })
      .returning()
      .execute();

    const [user3] = await db.insert(usersTable)
      .values({ ...testUser3, tenant_id: restaurant2.id })
      .returning()
      .execute();

    // Create customer profiles for different tenants
    const customerProfile1 = {
      user_id: user1.id,
      tenant_id: restaurant1.id,
      notes: 'Regular customer, prefers window tables',
      preferences: { dietary: 'vegetarian', seating: 'window' },
      total_reservations: 5,
      no_show_count: 0,
      vip_status: true
    };

    const customerProfile2 = {
      user_id: user2.id,
      tenant_id: restaurant1.id,
      notes: 'Birthday party regular',
      preferences: { occasion: 'birthday' },
      total_reservations: 3,
      no_show_count: 1,
      vip_status: false
    };

    const customerProfile3 = {
      user_id: user3.id,
      tenant_id: restaurant2.id, // Different tenant
      notes: 'Business lunch customer',
      preferences: { seating: 'quiet' },
      total_reservations: 2,
      no_show_count: 0,
      vip_status: false
    };

    await db.insert(customerProfilesTable)
      .values([customerProfile1, customerProfile2, customerProfile3])
      .execute();

    // Get customer profiles for restaurant1
    const profiles = await getCustomerProfiles(restaurant1.id);

    // Should only return profiles for the specified tenant
    expect(profiles).toHaveLength(2);
    
    // Verify tenant isolation - no profiles from restaurant2
    profiles.forEach(profile => {
      expect(profile.tenant_id).toEqual(restaurant1.id);
    });

    // Check that we got the right profiles
    const profileUserIds = profiles.map(p => p.user_id).sort();
    expect(profileUserIds).toEqual([user1.id, user2.id].sort());

    // Verify profile data
    const profile1 = profiles.find(p => p.user_id === user1.id);
    expect(profile1?.notes).toEqual('Regular customer, prefers window tables');
    expect(profile1?.vip_status).toBe(true);
    expect(profile1?.total_reservations).toEqual(5);
    expect(profile1?.created_at).toBeInstanceOf(Date);
  });

  it('should apply pagination correctly', async () => {
    // Create restaurant
    const [restaurant] = await db.insert(restaurantsTable)
      .values(testRestaurant1)
      .returning()
      .execute();

    // Create multiple users and customer profiles
    const users = [];
    for (let i = 0; i < 5; i++) {
      const [user] = await db.insert(usersTable)
        .values({
          firebase_uid: `firebase_user_${i}`,
          email: `user${i}@test.com`,
          role: 'customer' as const,
          tenant_id: restaurant.id,
          first_name: `User${i}`,
          last_name: 'Test',
          preferred_language: 'en' as const
        })
        .returning()
        .execute();
      users.push(user);
    }

    // Create customer profiles
    for (let i = 0; i < 5; i++) {
      await db.insert(customerProfilesTable)
        .values({
          user_id: users[i].id,
          tenant_id: restaurant.id,
          notes: `Customer ${i} notes`,
          total_reservations: i + 1,
          no_show_count: 0,
          vip_status: i % 2 === 0
        })
        .execute();
    }

    // Test pagination - first page
    const pagination1: Pagination = { page: 1, limit: 2 };
    const page1 = await getCustomerProfiles(restaurant.id, pagination1);
    expect(page1).toHaveLength(2);

    // Test pagination - second page
    const pagination2: Pagination = { page: 2, limit: 2 };
    const page2 = await getCustomerProfiles(restaurant.id, pagination2);
    expect(page2).toHaveLength(2);

    // Test pagination - third page (remaining records)
    const pagination3: Pagination = { page: 3, limit: 2 };
    const page3 = await getCustomerProfiles(restaurant.id, pagination3);
    expect(page3).toHaveLength(1);

    // Verify no overlap between pages
    const page1UserIds = page1.map(p => p.user_id);
    const page2UserIds = page2.map(p => p.user_id);
    const page3UserIds = page3.map(p => p.user_id);

    // No user should appear on multiple pages
    expect(page1UserIds.some(id => page2UserIds.includes(id))).toBe(false);
    expect(page1UserIds.some(id => page3UserIds.includes(id))).toBe(false);
    expect(page2UserIds.some(id => page3UserIds.includes(id))).toBe(false);
  });

  it('should return profiles ordered by creation date (newest first)', async () => {
    // Create restaurant
    const [restaurant] = await db.insert(restaurantsTable)
      .values(testRestaurant1)
      .returning()
      .execute();

    // Create users
    const [user1] = await db.insert(usersTable)
      .values({ ...testUser1, tenant_id: restaurant.id })
      .returning()
      .execute();

    const [user2] = await db.insert(usersTable)
      .values({ ...testUser2, tenant_id: restaurant.id })
      .returning()
      .execute();

    // Create customer profiles with deliberate timing
    const [profile1] = await db.insert(customerProfilesTable)
      .values({
        user_id: user1.id,
        tenant_id: restaurant.id,
        notes: 'First profile',
        total_reservations: 1,
        no_show_count: 0,
        vip_status: false
      })
      .returning()
      .execute();

    // Small delay to ensure different timestamps
    await new Promise(resolve => setTimeout(resolve, 10));

    const [profile2] = await db.insert(customerProfilesTable)
      .values({
        user_id: user2.id,
        tenant_id: restaurant.id,
        notes: 'Second profile',
        total_reservations: 2,
        no_show_count: 0,
        vip_status: false
      })
      .returning()
      .execute();

    const profiles = await getCustomerProfiles(restaurant.id);

    expect(profiles).toHaveLength(2);
    // Should be ordered by created_at desc (newest first)
    expect(profiles[0].created_at >= profiles[1].created_at).toBe(true);
    expect(profiles[0].notes).toEqual('Second profile');
    expect(profiles[1].notes).toEqual('First profile');
  });

  it('should return empty array when no profiles exist for tenant', async () => {
    // Create restaurant but no customer profiles
    const [restaurant] = await db.insert(restaurantsTable)
      .values(testRestaurant1)
      .returning()
      .execute();

    const profiles = await getCustomerProfiles(restaurant.id);
    expect(profiles).toHaveLength(0);
    expect(Array.isArray(profiles)).toBe(true);
  });

  it('should work without pagination parameter', async () => {
    // Create restaurant
    const [restaurant] = await db.insert(restaurantsTable)
      .values(testRestaurant1)
      .returning()
      .execute();

    // Create user and profile
    const [user] = await db.insert(usersTable)
      .values({ ...testUser1, tenant_id: restaurant.id })
      .returning()
      .execute();

    await db.insert(customerProfilesTable)
      .values({
        user_id: user.id,
        tenant_id: restaurant.id,
        notes: 'Test profile',
        total_reservations: 1,
        no_show_count: 0,
        vip_status: false
      })
      .execute();

    // Call without pagination parameter
    const profiles = await getCustomerProfiles(restaurant.id);

    expect(profiles).toHaveLength(1);
    expect(profiles[0].tenant_id).toEqual(restaurant.id);
    expect(profiles[0].notes).toEqual('Test profile');
  });

  it('should handle profiles with complex preferences and null values', async () => {
    // Create restaurant
    const [restaurant] = await db.insert(restaurantsTable)
      .values(testRestaurant1)
      .returning()
      .execute();

    // Create user
    const [user] = await db.insert(usersTable)
      .values({ ...testUser1, tenant_id: restaurant.id })
      .returning()
      .execute();

    // Create profile with complex preferences and null notes
    await db.insert(customerProfilesTable)
      .values({
        user_id: user.id,
        tenant_id: restaurant.id,
        notes: null,
        preferences: {
          dietary: ['vegetarian', 'gluten-free'],
          seating: 'booth',
          allergies: ['nuts', 'shellfish'],
          special_occasions: ['anniversary', 'birthday']
        },
        total_reservations: 10,
        no_show_count: 2,
        vip_status: true
      })
      .execute();

    const profiles = await getCustomerProfiles(restaurant.id);

    expect(profiles).toHaveLength(1);
    const profile = profiles[0];
    expect(profile.notes).toBeNull();
    expect(profile.preferences).toBeDefined();
    expect((profile.preferences as any).dietary).toEqual(['vegetarian', 'gluten-free']);
    expect((profile.preferences as any).seating).toEqual('booth');
    expect(profile.total_reservations).toEqual(10);
    expect(profile.no_show_count).toEqual(2);
    expect(profile.vip_status).toBe(true);
  });
});