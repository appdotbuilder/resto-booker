import { db } from '../db';
import { customerProfilesTable } from '../db/schema';
import { type CustomerProfile, type Pagination } from '../schema';
import { eq, desc } from 'drizzle-orm';

export async function getCustomerProfiles(tenantId: number, pagination?: Pagination): Promise<CustomerProfile[]> {
  try {
    // Build the base query
    const baseQuery = db.select()
      .from(customerProfilesTable)
      .where(eq(customerProfilesTable.tenant_id, tenantId))
      .orderBy(desc(customerProfilesTable.created_at));

    // Apply pagination if provided
    const finalQuery = pagination 
      ? baseQuery.limit(pagination.limit).offset((pagination.page - 1) * pagination.limit)
      : baseQuery;

    const results = await finalQuery.execute();

    // Transform the results to match the expected CustomerProfile type
    return results.map(result => ({
      ...result,
      preferences: result.preferences as Record<string, string> | null
    }));
  } catch (error) {
    console.error('Get customer profiles failed:', error);
    throw error;
  }
}