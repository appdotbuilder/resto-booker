import { db } from '../db';
import { customerProfilesTable, usersTable, restaurantsTable } from '../db/schema';
import { type CreateCustomerProfileInput, type CustomerProfile } from '../schema';
import { eq, and } from 'drizzle-orm';

export const createCustomerProfile = async (input: CreateCustomerProfileInput): Promise<CustomerProfile> => {
  try {
    // Validate that the user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .limit(1)
      .execute();

    if (user.length === 0) {
      throw new Error(`User with id ${input.user_id} does not exist`);
    }

    // Validate that the restaurant (tenant) exists
    const restaurant = await db.select()
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, input.tenant_id))
      .limit(1)
      .execute();

    if (restaurant.length === 0) {
      throw new Error(`Restaurant with id ${input.tenant_id} does not exist`);
    }

    // Check if customer profile already exists for this user and tenant
    const existingProfile = await db.select()
      .from(customerProfilesTable)
      .where(and(
        eq(customerProfilesTable.user_id, input.user_id),
        eq(customerProfilesTable.tenant_id, input.tenant_id)
      ))
      .limit(1)
      .execute();

    if (existingProfile.length > 0) {
      throw new Error(`Customer profile already exists for user ${input.user_id} at restaurant ${input.tenant_id}`);
    }

    // Insert customer profile record
    const result = await db.insert(customerProfilesTable)
      .values({
        user_id: input.user_id,
        tenant_id: input.tenant_id,
        notes: input.notes || null,
        preferences: input.preferences || null,
        vip_status: input.vip_status || false
      })
      .returning()
      .execute();

    const profile = result[0];
    return {
      ...profile,
      preferences: profile.preferences as Record<string, string> | null
    };
  } catch (error) {
    console.error('Customer profile creation failed:', error);
    throw error;
  }
};