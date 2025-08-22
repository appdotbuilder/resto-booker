import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable } from '../db/schema';
import { type CreateUserInput, createUserInputSchema } from '../schema';
import { createUser } from '../handlers/create_user';
import { eq } from 'drizzle-orm';

describe('createUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create an admin user without tenant_id', async () => {
    const testInput: CreateUserInput = {
      firebase_uid: 'firebase123',
      email: 'admin@test.com',
      role: 'admin',
      first_name: 'Admin',
      last_name: 'User',
      phone: '+1234567890',
      preferred_language: 'en'
    };

    const result = await createUser(testInput);

    // Verify returned data
    expect(result.firebase_uid).toEqual('firebase123');
    expect(result.email).toEqual('admin@test.com');
    expect(result.role).toEqual('admin');
    expect(result.tenant_id).toBeNull();
    expect(result.first_name).toEqual('Admin');
    expect(result.last_name).toEqual('User');
    expect(result.phone).toEqual('+1234567890');
    expect(result.preferred_language).toEqual('en');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a restaurant_owner with tenant_id', async () => {
    // First create a restaurant
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'restaurant@test.com',
        phone: '+1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'America/New_York',
        opening_hours: { monday: '9:00-22:00' },
        max_party_size: 8,
        advance_booking_days: 30,
        booking_window_hours: 2
      })
      .returning()
      .execute();

    const testInput: CreateUserInput = {
      firebase_uid: 'firebase456',
      email: 'owner@restaurant.com',
      role: 'restaurant_owner',
      tenant_id: restaurant[0].id,
      first_name: 'Restaurant',
      last_name: 'Owner',
      preferred_language: 'it'
    };

    const result = await createUser(testInput);

    // Verify returned data
    expect(result.firebase_uid).toEqual('firebase456');
    expect(result.email).toEqual('owner@restaurant.com');
    expect(result.role).toEqual('restaurant_owner');
    expect(result.tenant_id).toEqual(restaurant[0].id);
    expect(result.first_name).toEqual('Restaurant');
    expect(result.last_name).toEqual('Owner');
    expect(result.phone).toBeNull();
    expect(result.preferred_language).toEqual('it');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a customer user', async () => {
    // Create a restaurant first
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'restaurant@test.com',
        phone: '+1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'America/New_York',
        opening_hours: { monday: '9:00-22:00' },
        max_party_size: 8,
        advance_booking_days: 30,
        booking_window_hours: 2
      })
      .returning()
      .execute();

    const testInput: CreateUserInput = {
      firebase_uid: 'firebase789',
      email: 'customer@test.com',
      role: 'customer',
      tenant_id: restaurant[0].id,
      first_name: 'John',
      last_name: 'Customer',
      preferred_language: 'en'
      // phone omitted to test optional field
    };

    const result = await createUser(testInput);

    // Verify returned data
    expect(result.firebase_uid).toEqual('firebase789');
    expect(result.email).toEqual('customer@test.com');
    expect(result.role).toEqual('customer');
    expect(result.tenant_id).toEqual(restaurant[0].id);
    expect(result.first_name).toEqual('John');
    expect(result.last_name).toEqual('Customer');
    expect(result.phone).toBeNull();
    expect(result.preferred_language).toEqual('en'); // Explicit value, not default
    expect(result.id).toBeDefined();
  });

  it('should save user to database correctly', async () => {
    const testInput: CreateUserInput = {
      firebase_uid: 'firebase_test',
      email: 'test@example.com',
      role: 'admin',
      first_name: 'Test',
      last_name: 'User',
      phone: '+9876543210',
      preferred_language: 'en'
    };

    const result = await createUser(testInput);

    // Query database to verify data was saved
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, result.id))
      .execute();

    expect(users).toHaveLength(1);
    expect(users[0].firebase_uid).toEqual('firebase_test');
    expect(users[0].email).toEqual('test@example.com');
    expect(users[0].role).toEqual('admin');
    expect(users[0].first_name).toEqual('Test');
    expect(users[0].last_name).toEqual('User');
    expect(users[0].phone).toEqual('+9876543210');
    expect(users[0].preferred_language).toEqual('en');
    expect(users[0].tenant_id).toBeNull();
    expect(users[0].created_at).toBeInstanceOf(Date);
    expect(users[0].updated_at).toBeInstanceOf(Date);
  });

  it('should handle staff member creation', async () => {
    // Create a restaurant first
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'restaurant@test.com',
        phone: '+1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'America/New_York',
        opening_hours: { monday: '9:00-22:00' },
        max_party_size: 8,
        advance_booking_days: 30,
        booking_window_hours: 2
      })
      .returning()
      .execute();

    const testInput: CreateUserInput = {
      firebase_uid: 'staff_firebase_uid',
      email: 'staff@restaurant.com',
      role: 'staff',
      tenant_id: restaurant[0].id,
      first_name: 'Staff',
      last_name: 'Member',
      phone: '+1111111111',
      preferred_language: 'it'
    };

    const result = await createUser(testInput);

    expect(result.role).toEqual('staff');
    expect(result.tenant_id).toEqual(restaurant[0].id);
    expect(result.first_name).toEqual('Staff');
    expect(result.last_name).toEqual('Member');
    expect(result.preferred_language).toEqual('it');
  });

  it('should handle invalid tenant_id gracefully', async () => {
    const testInput: CreateUserInput = {
      firebase_uid: 'firebase_invalid',
      email: 'invalid@test.com',
      role: 'restaurant_owner',
      tenant_id: 99999, // Non-existent restaurant ID (but no FK constraint in schema)
      first_name: 'Invalid',
      last_name: 'User',
      preferred_language: 'en'
    };

    // Since there's no foreign key constraint in the schema, this should succeed
    const result = await createUser(testInput);
    expect(result.tenant_id).toEqual(99999);
    expect(result.role).toEqual('restaurant_owner');
  });

  it('should handle duplicate firebase_uid gracefully', async () => {
    const testInput: CreateUserInput = {
      firebase_uid: 'duplicate_uid',
      email: 'user1@test.com',
      role: 'admin',
      first_name: 'First',
      last_name: 'User',
      preferred_language: 'en'
    };

    // Create first user
    await createUser(testInput);

    // Try to create another user with same firebase_uid
    const duplicateInput: CreateUserInput = {
      ...testInput,
      email: 'user2@test.com',
      first_name: 'Second'
    };

    await expect(createUser(duplicateInput)).rejects.toThrow(/duplicate key value violates unique constraint/i);
  });

  it('should handle duplicate email gracefully', async () => {
    const testInput: CreateUserInput = {
      firebase_uid: 'firebase_uid1',
      email: 'duplicate@test.com',
      role: 'admin',
      first_name: 'First',
      last_name: 'User',
      preferred_language: 'en'
    };

    // Create first user
    await createUser(testInput);

    // Try to create another user with same email
    const duplicateInput: CreateUserInput = {
      ...testInput,
      firebase_uid: 'firebase_uid2',
      first_name: 'Second'
    };

    await expect(createUser(duplicateInput)).rejects.toThrow(/duplicate key value violates unique constraint/i);
  });

  it('should apply Zod default for preferred_language when parsed by API layer', async () => {
    // Note: This test simulates what happens when the API layer parses input
    // The handler itself receives already-parsed input with defaults applied
    const inputWithoutLanguage = {
      firebase_uid: 'firebase_default_test',
      email: 'default@test.com',
      role: 'admin' as const,
      first_name: 'Default',
      last_name: 'User'
    };

    // Simulate Zod parsing that would happen in API layer
    const parsedInput = createUserInputSchema.parse(inputWithoutLanguage);
    
    // Verify default was applied during parsing
    expect(parsedInput.preferred_language).toEqual('en');

    // Test handler with parsed input
    const result = await createUser(parsedInput);
    expect(result.preferred_language).toEqual('en');
  });
});