import { db } from '../db';
import { staffMembersTable, usersTable, restaurantsTable } from '../db/schema';
import { type CreateStaffMemberInput, type StaffMember } from '../schema';
import { eq, and } from 'drizzle-orm';

export const createStaffMember = async (input: CreateStaffMemberInput): Promise<StaffMember> => {
  try {
    // Validate that the user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error(`User with ID ${input.user_id} does not exist`);
    }

    // Validate that the restaurant (tenant) exists
    const restaurant = await db.select()
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, input.tenant_id))
      .execute();

    if (restaurant.length === 0) {
      throw new Error(`Restaurant with ID ${input.tenant_id} does not exist`);
    }

    // Check if staff member already exists for this user and tenant
    const existingStaffMember = await db.select()
      .from(staffMembersTable)
      .where(and(
        eq(staffMembersTable.user_id, input.user_id),
        eq(staffMembersTable.tenant_id, input.tenant_id)
      ))
      .execute();

    if (existingStaffMember.length > 0) {
      throw new Error(`Staff member already exists for user ${input.user_id} at restaurant ${input.tenant_id}`);
    }

    // Insert staff member record
    const result = await db.insert(staffMembersTable)
      .values({
        user_id: input.user_id,
        tenant_id: input.tenant_id,
        position: input.position,
        permissions: input.permissions
      })
      .returning()
      .execute();

    // Convert permissions from unknown to string[] for proper typing
    const staffMember = result[0];
    return {
      ...staffMember,
      permissions: staffMember.permissions as string[]
    };
  } catch (error) {
    console.error('Staff member creation failed:', error);
    throw error;
  }
};