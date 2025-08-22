import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable, staffMembersTable } from '../db/schema';
import { type CreateStaffMemberInput } from '../schema';
import { createStaffMember } from '../handlers/create_staff_member';
import { eq, and } from 'drizzle-orm';

describe('createStaffMember', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a staff member', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid-123',
        email: 'staff@test.com',
        role: 'staff',
        first_name: 'John',
        last_name: 'Doe',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const user = userResult[0];

    // Create prerequisite restaurant
    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'restaurant@test.com',
        phone: '+1234567890',
        address: '123 Test St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'America/New_York',
        opening_hours: { monday: '9:00-21:00', tuesday: '9:00-21:00' }
      })
      .returning()
      .execute();

    const restaurant = restaurantResult[0];

    const testInput: CreateStaffMemberInput = {
      user_id: user.id,
      tenant_id: restaurant.id,
      position: 'Server',
      permissions: ['view_reservations', 'create_reservations']
    };

    const result = await createStaffMember(testInput);

    // Basic field validation
    expect(result.user_id).toEqual(user.id);
    expect(result.tenant_id).toEqual(restaurant.id);
    expect(result.position).toEqual('Server');
    expect(result.permissions).toEqual(['view_reservations', 'create_reservations']);
    expect(result.is_active).toBe(true);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save staff member to database', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid-456',
        email: 'manager@test.com',
        role: 'staff',
        first_name: 'Jane',
        last_name: 'Smith',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const user = userResult[0];

    // Create prerequisite restaurant
    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Another Restaurant',
        email: 'another@test.com',
        phone: '+1987654321',
        address: '456 Another St',
        city: 'Another City',
        country: 'Another Country',
        timezone: 'UTC',
        opening_hours: { wednesday: '10:00-22:00' }
      })
      .returning()
      .execute();

    const restaurant = restaurantResult[0];

    const testInput: CreateStaffMemberInput = {
      user_id: user.id,
      tenant_id: restaurant.id,
      position: 'Manager',
      permissions: ['view_reservations', 'create_reservations', 'edit_reservations', 'cancel_reservations']
    };

    const result = await createStaffMember(testInput);

    // Query database to verify staff member was saved
    const staffMembers = await db.select()
      .from(staffMembersTable)
      .where(eq(staffMembersTable.id, result.id))
      .execute();

    expect(staffMembers).toHaveLength(1);
    expect(staffMembers[0].user_id).toEqual(user.id);
    expect(staffMembers[0].tenant_id).toEqual(restaurant.id);
    expect(staffMembers[0].position).toEqual('Manager');
    expect(staffMembers[0].permissions).toEqual(['view_reservations', 'create_reservations', 'edit_reservations', 'cancel_reservations']);
    expect(staffMembers[0].is_active).toBe(true);
    expect(staffMembers[0].created_at).toBeInstanceOf(Date);
    expect(staffMembers[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error when user does not exist', async () => {
    // Create prerequisite restaurant
    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'restaurant@test.com',
        phone: '+1234567890',
        address: '123 Test St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'America/New_York',
        opening_hours: { monday: '9:00-21:00' }
      })
      .returning()
      .execute();

    const restaurant = restaurantResult[0];

    const testInput: CreateStaffMemberInput = {
      user_id: 99999, // Non-existent user ID
      tenant_id: restaurant.id,
      position: 'Server',
      permissions: ['view_reservations']
    };

    await expect(createStaffMember(testInput)).rejects.toThrow(/user with id 99999 does not exist/i);
  });

  it('should throw error when restaurant does not exist', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid-789',
        email: 'staff@test.com',
        role: 'staff',
        first_name: 'Bob',
        last_name: 'Johnson',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const user = userResult[0];

    const testInput: CreateStaffMemberInput = {
      user_id: user.id,
      tenant_id: 99999, // Non-existent restaurant ID
      position: 'Server',
      permissions: ['view_reservations']
    };

    await expect(createStaffMember(testInput)).rejects.toThrow(/restaurant with id 99999 does not exist/i);
  });

  it('should throw error when staff member already exists', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid-duplicate',
        email: 'duplicate@test.com',
        role: 'staff',
        first_name: 'Alice',
        last_name: 'Brown',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const user = userResult[0];

    // Create prerequisite restaurant
    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Duplicate Test Restaurant',
        email: 'duplicate@restaurant.com',
        phone: '+1111111111',
        address: '789 Duplicate St',
        city: 'Duplicate City',
        country: 'Duplicate Country',
        timezone: 'America/Los_Angeles',
        opening_hours: { friday: '11:00-23:00' }
      })
      .returning()
      .execute();

    const restaurant = restaurantResult[0];

    // Create first staff member
    await db.insert(staffMembersTable)
      .values({
        user_id: user.id,
        tenant_id: restaurant.id,
        position: 'Host',
        permissions: ['view_reservations']
      })
      .execute();

    const testInput: CreateStaffMemberInput = {
      user_id: user.id,
      tenant_id: restaurant.id,
      position: 'Server',
      permissions: ['view_reservations', 'create_reservations']
    };

    await expect(createStaffMember(testInput)).rejects.toThrow(/staff member already exists/i);
  });

  it('should allow same user to be staff at different restaurants', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid-multi',
        email: 'multi@test.com',
        role: 'staff',
        first_name: 'Charlie',
        last_name: 'Wilson',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const user = userResult[0];

    // Create first restaurant
    const restaurant1Result = await db.insert(restaurantsTable)
      .values({
        name: 'Restaurant One',
        email: 'restaurant1@test.com',
        phone: '+1222222222',
        address: '111 First St',
        city: 'First City',
        country: 'First Country',
        timezone: 'America/Chicago',
        opening_hours: { saturday: '12:00-24:00' }
      })
      .returning()
      .execute();

    const restaurant1 = restaurant1Result[0];

    // Create second restaurant
    const restaurant2Result = await db.insert(restaurantsTable)
      .values({
        name: 'Restaurant Two',
        email: 'restaurant2@test.com',
        phone: '+1333333333',
        address: '222 Second St',
        city: 'Second City',
        country: 'Second Country',
        timezone: 'America/Denver',
        opening_hours: { sunday: '13:00-21:00' }
      })
      .returning()
      .execute();

    const restaurant2 = restaurant2Result[0];

    // Create staff member at first restaurant
    const testInput1: CreateStaffMemberInput = {
      user_id: user.id,
      tenant_id: restaurant1.id,
      position: 'Server',
      permissions: ['view_reservations']
    };

    const result1 = await createStaffMember(testInput1);
    expect(result1.tenant_id).toEqual(restaurant1.id);

    // Create staff member at second restaurant (should succeed)
    const testInput2: CreateStaffMemberInput = {
      user_id: user.id,
      tenant_id: restaurant2.id,
      position: 'Manager',
      permissions: ['view_reservations', 'create_reservations', 'edit_reservations']
    };

    const result2 = await createStaffMember(testInput2);
    expect(result2.tenant_id).toEqual(restaurant2.id);

    // Verify both staff members exist in database
    const staffMembers = await db.select()
      .from(staffMembersTable)
      .where(eq(staffMembersTable.user_id, user.id))
      .execute();

    expect(staffMembers).toHaveLength(2);
    expect(staffMembers.map(sm => sm.tenant_id).sort()).toEqual([restaurant1.id, restaurant2.id].sort());
  });

  it('should create staff member with complex permissions array', async () => {
    // Create prerequisite user
    const userResult = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid-complex',
        email: 'complex@test.com',
        role: 'staff',
        first_name: 'David',
        last_name: 'Miller',
        preferred_language: 'it'
      })
      .returning()
      .execute();

    const user = userResult[0];

    // Create prerequisite restaurant
    const restaurantResult = await db.insert(restaurantsTable)
      .values({
        name: 'Complex Restaurant',
        email: 'complex@restaurant.com',
        phone: '+1444444444',
        address: '333 Complex Ave',
        city: 'Complex City',
        country: 'Complex Country',
        timezone: 'Europe/Rome',
        opening_hours: { 
          monday: '9:00-22:00',
          tuesday: '9:00-22:00',
          wednesday: '9:00-22:00',
          thursday: '9:00-22:00',
          friday: '9:00-23:00',
          saturday: '10:00-23:00',
          sunday: '10:00-21:00'
        }
      })
      .returning()
      .execute();

    const restaurant = restaurantResult[0];

    const complexPermissions = [
      'view_reservations',
      'create_reservations',
      'edit_reservations',
      'cancel_reservations',
      'view_customer_profiles',
      'edit_customer_profiles',
      'view_reports',
      'manage_tables',
      'send_notifications'
    ];

    const testInput: CreateStaffMemberInput = {
      user_id: user.id,
      tenant_id: restaurant.id,
      position: 'Assistant Manager',
      permissions: complexPermissions
    };

    const result = await createStaffMember(testInput);

    expect(result.permissions).toEqual(complexPermissions);
    expect(result.position).toEqual('Assistant Manager');

    // Verify in database
    const staffMembers = await db.select()
      .from(staffMembersTable)
      .where(eq(staffMembersTable.id, result.id))
      .execute();

    expect(staffMembers[0].permissions).toEqual(complexPermissions);
  });
});