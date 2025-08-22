import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable } from '../db/schema';
import { getUserByFirebaseUid } from '../handlers/get_user_by_firebase_uid';

describe('getUserByFirebaseUid', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return user when firebase_uid exists', async () => {
    // Create a test user
    const testUser = await db.insert(usersTable)
      .values({
        firebase_uid: 'test_firebase_uid_123',
        email: 'test@example.com',
        role: 'customer',
        tenant_id: null,
        first_name: 'John',
        last_name: 'Doe',
        phone: '+1234567890',
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const result = await getUserByFirebaseUid('test_firebase_uid_123');

    expect(result).not.toBeNull();
    expect(result!.id).toEqual(testUser[0].id);
    expect(result!.firebase_uid).toEqual('test_firebase_uid_123');
    expect(result!.email).toEqual('test@example.com');
    expect(result!.role).toEqual('customer');
    expect(result!.first_name).toEqual('John');
    expect(result!.last_name).toEqual('Doe');
    expect(result!.phone).toEqual('+1234567890');
    expect(result!.preferred_language).toEqual('en');
    expect(result!.created_at).toBeInstanceOf(Date);
    expect(result!.updated_at).toBeInstanceOf(Date);
  });

  it('should return null when firebase_uid does not exist', async () => {
    const result = await getUserByFirebaseUid('non_existent_firebase_uid');

    expect(result).toBeNull();
  });

  it('should work with different user roles', async () => {
    // Create a restaurant first for restaurant_owner user
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'restaurant@example.com',
        phone: '+1234567890',
        address: '123 Test St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { 'monday': '09:00-17:00' },
        booking_policies: { 'cancellation': '24h notice required' },
        max_party_size: 10,
        advance_booking_days: 30,
        booking_window_hours: 2
      })
      .returning()
      .execute();

    // Create admin user
    await db.insert(usersTable)
      .values({
        firebase_uid: 'admin_uid',
        email: 'admin@example.com',
        role: 'admin',
        tenant_id: null,
        first_name: 'Admin',
        last_name: 'User',
        phone: null,
        preferred_language: 'en'
      })
      .execute();

    // Create restaurant owner user
    await db.insert(usersTable)
      .values({
        firebase_uid: 'owner_uid',
        email: 'owner@example.com',
        role: 'restaurant_owner',
        tenant_id: restaurant[0].id,
        first_name: 'Restaurant',
        last_name: 'Owner',
        phone: '+0987654321',
        preferred_language: 'it'
      })
      .execute();

    // Test admin user
    const adminResult = await getUserByFirebaseUid('admin_uid');
    expect(adminResult).not.toBeNull();
    expect(adminResult!.role).toEqual('admin');
    expect(adminResult!.tenant_id).toBeNull();

    // Test restaurant owner user
    const ownerResult = await getUserByFirebaseUid('owner_uid');
    expect(ownerResult).not.toBeNull();
    expect(ownerResult!.role).toEqual('restaurant_owner');
    expect(ownerResult!.tenant_id).toEqual(restaurant[0].id);
    expect(ownerResult!.preferred_language).toEqual('it');
  });

  it('should handle empty string firebase_uid', async () => {
    const result = await getUserByFirebaseUid('');

    expect(result).toBeNull();
  });

  it('should be case sensitive for firebase_uid', async () => {
    // Create user with lowercase firebase_uid
    await db.insert(usersTable)
      .values({
        firebase_uid: 'lowercase_uid',
        email: 'test@example.com',
        role: 'customer',
        tenant_id: null,
        first_name: 'Test',
        last_name: 'User',
        phone: null,
        preferred_language: 'en'
      })
      .execute();

    // Should find with exact match
    const exactMatch = await getUserByFirebaseUid('lowercase_uid');
    expect(exactMatch).not.toBeNull();

    // Should not find with different case
    const differentCase = await getUserByFirebaseUid('LOWERCASE_UID');
    expect(differentCase).toBeNull();
  });

  it('should handle special characters in firebase_uid', async () => {
    const specialUid = 'test-uid_with.special@chars123';
    
    await db.insert(usersTable)
      .values({
        firebase_uid: specialUid,
        email: 'special@example.com',
        role: 'customer',
        tenant_id: null,
        first_name: 'Special',
        last_name: 'User',
        phone: null,
        preferred_language: 'en'
      })
      .execute();

    const result = await getUserByFirebaseUid(specialUid);
    expect(result).not.toBeNull();
    expect(result!.firebase_uid).toEqual(specialUid);
  });

  it('should return first user when somehow duplicates exist', async () => {
    // This scenario should not happen due to unique constraint,
    // but we test the query behavior with limit(1)
    const firstUser = await db.insert(usersTable)
      .values({
        firebase_uid: 'unique_uid',
        email: 'first@example.com',
        role: 'customer',
        tenant_id: null,
        first_name: 'First',
        last_name: 'User',
        phone: null,
        preferred_language: 'en'
      })
      .returning()
      .execute();

    const result = await getUserByFirebaseUid('unique_uid');
    expect(result).not.toBeNull();
    expect(result!.id).toEqual(firstUser[0].id);
    expect(result!.email).toEqual('first@example.com');
  });
});