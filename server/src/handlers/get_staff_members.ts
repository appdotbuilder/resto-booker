import { db } from '../db';
import { staffMembersTable, usersTable } from '../db/schema';
import { type StaffMember } from '../schema';
import { eq, and } from 'drizzle-orm';

export async function getStaffMembers(tenantId: number): Promise<StaffMember[]> {
  try {
    // Query staff members for the specific tenant with their user information
    const results = await db.select({
      id: staffMembersTable.id,
      user_id: staffMembersTable.user_id,
      tenant_id: staffMembersTable.tenant_id,
      position: staffMembersTable.position,
      permissions: staffMembersTable.permissions,
      is_active: staffMembersTable.is_active,
      created_at: staffMembersTable.created_at,
      updated_at: staffMembersTable.updated_at,
      first_name: usersTable.first_name,
      last_name: usersTable.last_name,
      email: usersTable.email,
      phone: usersTable.phone,
      preferred_language: usersTable.preferred_language
    })
    .from(staffMembersTable)
    .innerJoin(usersTable, eq(staffMembersTable.user_id, usersTable.id))
    .where(eq(staffMembersTable.tenant_id, tenantId))
    .execute();

    // Map the joined results back to StaffMember schema format
    return results.map(result => ({
      id: result.id,
      user_id: result.user_id,
      tenant_id: result.tenant_id,
      position: result.position,
      permissions: result.permissions as string[],
      is_active: result.is_active,
      created_at: result.created_at,
      updated_at: result.updated_at
    }));
  } catch (error) {
    console.error('Failed to fetch staff members:', error);
    throw error;
  }
}