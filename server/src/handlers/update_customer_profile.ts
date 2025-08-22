import { db } from '../db';
import { customerProfilesTable } from '../db/schema';
import { type UpdateCustomerProfileInput, type CustomerProfile } from '../schema';
import { eq } from 'drizzle-orm';

export const updateCustomerProfile = async (input: UpdateCustomerProfileInput): Promise<CustomerProfile> => {
  try {
    // Check if customer profile exists
    const existingProfile = await db.select()
      .from(customerProfilesTable)
      .where(eq(customerProfilesTable.id, input.id))
      .execute();

    if (existingProfile.length === 0) {
      throw new Error(`Customer profile with id ${input.id} not found`);
    }

    // Build update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.notes !== undefined) {
      updateData.notes = input.notes;
    }

    if (input.preferences !== undefined) {
      updateData.preferences = input.preferences;
    }

    if (input.vip_status !== undefined) {
      updateData.vip_status = input.vip_status;
    }

    // Update customer profile
    const result = await db.update(customerProfilesTable)
      .set(updateData)
      .where(eq(customerProfilesTable.id, input.id))
      .returning()
      .execute();

    return result[0] as CustomerProfile;
  } catch (error) {
    console.error('Customer profile update failed:', error);
    throw error;
  }
};