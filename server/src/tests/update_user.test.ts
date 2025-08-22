import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type UpdateUserInput, type CreateUserInput } from '../schema';
import { updateUser } from '../handlers/update_user';
import { eq } from 'drizzle-orm';

// Helper function to create a test user
async function createTestUser(userData: Partial<CreateUserInput> = {}) {
  const defaultUser = {
    firebase_uid: 'test-uid-123',
    email: 'test@example.com',
    role: 'customer' as const,
    first_name: 'John',
    last_name: 'Doe',
    phone: '+1234567890',
    preferred_language: 'en' as const,
    ...userData
  };

  const result = await db.insert(usersTable)
    .values(defaultUser)
    .returning()
    .execute();

  return result[0];
}

describe('updateUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update user first name', async () => {
    const user = await createTestUser();
    
    const updateInput: UpdateUserInput = {
      id: user.id,
      first_name: 'Jane'
    };

    const result = await updateUser(updateInput);

    expect(result.id).toEqual(user.id);
    expect(result.first_name).toEqual('Jane');
    expect(result.last_name).toEqual('Doe'); // Unchanged
    expect(result.email).toEqual(user.email); // Unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update user last name', async () => {
    const user = await createTestUser();
    
    const updateInput: UpdateUserInput = {
      id: user.id,
      last_name: 'Smith'
    };

    const result = await updateUser(updateInput);

    expect(result.first_name).toEqual('John'); // Unchanged
    expect(result.last_name).toEqual('Smith');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update phone number', async () => {
    const user = await createTestUser();
    
    const updateInput: UpdateUserInput = {
      id: user.id,
      phone: '+9876543210'
    };

    const result = await updateUser(updateInput);

    expect(result.phone).toEqual('+9876543210');
    expect(result.first_name).toEqual('John'); // Unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should set phone to null', async () => {
    const user = await createTestUser();
    
    const updateInput: UpdateUserInput = {
      id: user.id,
      phone: null
    };

    const result = await updateUser(updateInput);

    expect(result.phone).toBeNull();
    expect(result.first_name).toEqual('John'); // Unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update preferred language', async () => {
    const user = await createTestUser();
    
    const updateInput: UpdateUserInput = {
      id: user.id,
      preferred_language: 'it'
    };

    const result = await updateUser(updateInput);

    expect(result.preferred_language).toEqual('it');
    expect(result.first_name).toEqual('John'); // Unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update multiple fields at once', async () => {
    const user = await createTestUser();
    
    const updateInput: UpdateUserInput = {
      id: user.id,
      first_name: 'Alice',
      last_name: 'Johnson',
      phone: '+5555555555',
      preferred_language: 'it'
    };

    const result = await updateUser(updateInput);

    expect(result.first_name).toEqual('Alice');
    expect(result.last_name).toEqual('Johnson');
    expect(result.phone).toEqual('+5555555555');
    expect(result.preferred_language).toEqual('it');
    expect(result.email).toEqual(user.email); // Unchanged
    expect(result.role).toEqual(user.role); // Unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should persist updates in database', async () => {
    const user = await createTestUser();
    
    const updateInput: UpdateUserInput = {
      id: user.id,
      first_name: 'Updated',
      phone: '+1111111111'
    };

    await updateUser(updateInput);

    // Verify in database
    const updatedUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(updatedUsers).toHaveLength(1);
    expect(updatedUsers[0].first_name).toEqual('Updated');
    expect(updatedUsers[0].phone).toEqual('+1111111111');
    expect(updatedUsers[0].last_name).toEqual('Doe'); // Unchanged
    expect(updatedUsers[0].updated_at).toBeInstanceOf(Date);
  });

  it('should update updated_at timestamp', async () => {
    const user = await createTestUser();
    const originalUpdatedAt = user.updated_at;

    // Small delay to ensure timestamp difference
    await new Promise(resolve => setTimeout(resolve, 1));
    
    const updateInput: UpdateUserInput = {
      id: user.id,
      first_name: 'Updated'
    };

    const result = await updateUser(updateInput);

    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.updated_at.getTime()).toBeGreaterThan(originalUpdatedAt.getTime());
  });

  it('should throw error for non-existent user', async () => {
    const updateInput: UpdateUserInput = {
      id: 99999, // Non-existent ID
      first_name: 'Updated'
    };

    await expect(updateUser(updateInput)).rejects.toThrow(/User not found/i);
  });

  it('should handle update with no changes gracefully', async () => {
    const user = await createTestUser();
    
    const updateInput: UpdateUserInput = {
      id: user.id
      // No fields to update
    };

    const result = await updateUser(updateInput);

    expect(result.id).toEqual(user.id);
    expect(result.first_name).toEqual('John'); // Unchanged
    expect(result.last_name).toEqual('Doe'); // Unchanged
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should work with users having different roles', async () => {
    const adminUser = await createTestUser({
      firebase_uid: 'admin-uid',
      email: 'admin@example.com',
      role: 'admin',
      first_name: 'Admin',
      last_name: 'User'
    });
    
    const updateInput: UpdateUserInput = {
      id: adminUser.id,
      first_name: 'Super Admin'
    };

    const result = await updateUser(updateInput);

    expect(result.first_name).toEqual('Super Admin');
    expect(result.role).toEqual('admin'); // Unchanged
  });
});