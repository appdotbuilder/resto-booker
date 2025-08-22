import { db } from '../db';
import { staffMembersTable } from '../db/schema';
import { type UpdateStaffMemberInput, type StaffMember } from '../schema';
import { eq } from 'drizzle-orm';

export const updateStaffMember = async (input: UpdateStaffMemberInput): Promise<StaffMember> => {
  try {
    // First check if the staff member exists
    const existingStaffMember = await db.select()
      .from(staffMembersTable)
      .where(eq(staffMembersTable.id, input.id))
      .execute();

    if (existingStaffMember.length === 0) {
      throw new Error(`Staff member with id ${input.id} not found`);
    }

    // Build update values from input
    const updateValues: Record<string, any> = {
      updated_at: new Date()
    };

    if (input.position !== undefined) {
      updateValues['position'] = input.position;
    }

    if (input.permissions !== undefined) {
      updateValues['permissions'] = input.permissions;
    }

    if (input.is_active !== undefined) {
      updateValues['is_active'] = input.is_active;
    }

    // Update the staff member
    const result = await db.update(staffMembersTable)
      .set(updateValues)
      .where(eq(staffMembersTable.id, input.id))
      .returning()
      .execute();

    const updatedStaffMember = result[0];
    
    // Ensure permissions is properly typed as string array
    return {
      ...updatedStaffMember,
      permissions: updatedStaffMember.permissions as string[]
    };
  } catch (error) {
    console.error('Staff member update failed:', error);
    throw error;
  }
};