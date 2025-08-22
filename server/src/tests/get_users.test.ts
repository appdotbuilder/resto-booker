import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type Pagination } from '../schema';
import { getUsers } from '../handlers/get_users';

// Test data
const testUsers = [
  {
    firebase_uid: 'admin-uid-1',
    email: 'admin@example.com',
    role: 'admin' as const,
    tenant_id: null,
    first_name: 'Admin',
    last_name: 'User',
    phone: '+1234567890',
    preferred_language: 'en' as const
  },
  {
    firebase_uid: 'owner-uid-1',
    email: 'owner@restaurant1.com',
    role: 'restaurant_owner' as const,
    tenant_id: 1,
    first_name: 'Restaurant',
    last_name: 'Owner',
    phone: '+1234567891',
    preferred_language: 'en' as const
  },
  {
    firebase_uid: 'staff-uid-1',
    email: 'staff@restaurant1.com',
    role: 'staff' as const,
    tenant_id: 1,
    first_name: 'Staff',
    last_name: 'Member',
    phone: '+1234567892',
    preferred_language: 'it' as const
  },
  {
    firebase_uid: 'customer-uid-1',
    email: 'customer1@example.com',
    role: 'customer' as const,
    tenant_id: 1,
    first_name: 'Customer',
    last_name: 'One',
    phone: null,
    preferred_language: 'en' as const
  },
  {
    firebase_uid: 'customer-uid-2',
    email: 'customer2@example.com',
    role: 'customer' as const,
    tenant_id: 2,
    first_name: 'Customer',
    last_name: 'Two',
    phone: '+1234567894',
    preferred_language: 'it' as const
  }
];

describe('getUsers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return all users when no pagination is provided', async () => {
    // Create test users
    await db.insert(usersTable).values(testUsers).execute();

    const result = await getUsers();

    expect(result).toHaveLength(5);
    expect(result[0]).toMatchObject({
      firebase_uid: 'admin-uid-1',
      email: 'admin@example.com',
      role: 'admin',
      tenant_id: null,
      first_name: 'Admin',
      last_name: 'User',
      preferred_language: 'en'
    });
    
    // Verify all users are returned
    const emails = result.map(u => u.email).sort();
    expect(emails).toEqual([
      'admin@example.com',
      'customer1@example.com',
      'customer2@example.com',
      'owner@restaurant1.com',
      'staff@restaurant1.com'
    ]);
  });

  it('should return empty array when no users exist', async () => {
    const result = await getUsers();
    expect(result).toHaveLength(0);
    expect(result).toEqual([]);
  });

  it('should apply pagination correctly', async () => {
    // Create test users
    await db.insert(usersTable).values(testUsers).execute();

    const pagination: Pagination = { page: 1, limit: 2 };
    const result = await getUsers(pagination);

    expect(result).toHaveLength(2);
    // Should return first 2 users based on insertion order
    expect(result[0].email).toBe('admin@example.com');
    expect(result[1].email).toBe('owner@restaurant1.com');
  });

  it('should handle second page pagination', async () => {
    // Create test users
    await db.insert(usersTable).values(testUsers).execute();

    const pagination: Pagination = { page: 2, limit: 2 };
    const result = await getUsers(pagination);

    expect(result).toHaveLength(2);
    // Should return users 3 and 4
    expect(result[0].email).toBe('staff@restaurant1.com');
    expect(result[1].email).toBe('customer1@example.com');
  });

  it('should handle pagination beyond available data', async () => {
    // Create only 2 test users
    await db.insert(usersTable).values(testUsers.slice(0, 2)).execute();

    const pagination: Pagination = { page: 3, limit: 2 };
    const result = await getUsers(pagination);

    expect(result).toHaveLength(0);
  });

  it('should handle large page size', async () => {
    // Create test users
    await db.insert(usersTable).values(testUsers).execute();

    const pagination: Pagination = { page: 1, limit: 100 };
    const result = await getUsers(pagination);

    expect(result).toHaveLength(5);
    // Should return all users when limit is larger than total
  });

  it('should return users with correct field types', async () => {
    // Create a test user
    await db.insert(usersTable).values([testUsers[0]]).execute();

    const result = await getUsers();

    expect(result).toHaveLength(1);
    const user = result[0];

    // Verify field types
    expect(typeof user.id).toBe('number');
    expect(typeof user.firebase_uid).toBe('string');
    expect(typeof user.email).toBe('string');
    expect(typeof user.role).toBe('string');
    expect(user.tenant_id).toBeNull();
    expect(typeof user.first_name).toBe('string');
    expect(typeof user.last_name).toBe('string');
    expect(user.phone).toBe('+1234567890');
    expect(typeof user.preferred_language).toBe('string');
    expect(user.created_at).toBeInstanceOf(Date);
    expect(user.updated_at).toBeInstanceOf(Date);
  });

  it('should handle users with different role types', async () => {
    // Create test users
    await db.insert(usersTable).values(testUsers).execute();

    const result = await getUsers();

    // Verify all role types are present
    const roles = result.map(u => u.role).sort();
    expect(roles).toEqual(['admin', 'customer', 'customer', 'restaurant_owner', 'staff']);

    // Verify users with different tenant relationships
    const adminUser = result.find(u => u.role === 'admin');
    const ownerUser = result.find(u => u.role === 'restaurant_owner');
    const customerUser = result.find(u => u.role === 'customer');

    expect(adminUser?.tenant_id).toBeNull();
    expect(ownerUser?.tenant_id).toBe(1);
    expect(customerUser?.tenant_id).toBeOneOf([1, 2]);
  });

  it('should handle users with different language preferences', async () => {
    // Create test users
    await db.insert(usersTable).values(testUsers).execute();

    const result = await getUsers();

    const englishUsers = result.filter(u => u.preferred_language === 'en');
    const italianUsers = result.filter(u => u.preferred_language === 'it');

    expect(englishUsers).toHaveLength(3);
    expect(italianUsers).toHaveLength(2);
  });

  it('should preserve nullable phone field correctly', async () => {
    // Create test users including one with null phone
    await db.insert(usersTable).values(testUsers).execute();

    const result = await getUsers();

    const userWithPhone = result.find(u => u.email === 'admin@example.com');
    const userWithoutPhone = result.find(u => u.email === 'customer1@example.com');

    expect(userWithPhone?.phone).toBe('+1234567890');
    expect(userWithoutPhone?.phone).toBeNull();
  });
});