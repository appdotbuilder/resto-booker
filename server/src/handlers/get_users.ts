import { db } from '../db';
import { usersTable } from '../db/schema';
import { type User, type Pagination } from '../schema';

export async function getUsers(pagination?: Pagination): Promise<User[]> {
  try {
    // Build query with conditional pagination
    const baseQuery = db.select().from(usersTable);
    
    let results;
    if (pagination) {
      const offset = (pagination.page - 1) * pagination.limit;
      results = await baseQuery.limit(pagination.limit).offset(offset).execute();
    } else {
      results = await baseQuery.execute();
    }

    // Convert results to match User schema format
    return results.map(user => ({
      id: user.id,
      firebase_uid: user.firebase_uid,
      email: user.email,
      role: user.role,
      tenant_id: user.tenant_id,
      first_name: user.first_name,
      last_name: user.last_name,
      phone: user.phone,
      preferred_language: user.preferred_language,
      created_at: user.created_at,
      updated_at: user.updated_at
    }));
  } catch (error) {
    console.error('Failed to get users:', error);
    throw error;
  }
}