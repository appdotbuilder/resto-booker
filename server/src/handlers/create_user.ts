import { db } from '../db';
import { usersTable } from '../db/schema';
import { type CreateUserInput, type User } from '../schema';

export const createUser = async (input: CreateUserInput): Promise<User> => {
  try {
    // Insert user record
    const result = await db.insert(usersTable)
      .values({
        firebase_uid: input.firebase_uid,
        email: input.email,
        role: input.role,
        tenant_id: input.tenant_id || null,
        first_name: input.first_name,
        last_name: input.last_name,
        phone: input.phone || null,
        preferred_language: input.preferred_language
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('User creation failed:', error);
    throw error;
  }
};