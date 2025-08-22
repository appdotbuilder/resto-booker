import { db } from '../db';
import { restaurantsTable } from '../db/schema';
import { type UpdateRestaurantInput, type Restaurant } from '../schema';
import { eq } from 'drizzle-orm';

export const updateRestaurant = async (input: UpdateRestaurantInput): Promise<Restaurant> => {
  try {
    // First verify the restaurant exists
    const existingRestaurant = await db.select()
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, input.id))
      .execute();

    if (existingRestaurant.length === 0) {
      throw new Error(`Restaurant with id ${input.id} not found`);
    }

    // Build update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.name !== undefined) updateData.name = input.name;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.email !== undefined) updateData.email = input.email;
    if (input.phone !== undefined) updateData.phone = input.phone;
    if (input.address !== undefined) updateData.address = input.address;
    if (input.city !== undefined) updateData.city = input.city;
    if (input.country !== undefined) updateData.country = input.country;
    if (input.timezone !== undefined) updateData.timezone = input.timezone;
    if (input.opening_hours !== undefined) updateData.opening_hours = input.opening_hours;
    if (input.booking_policies !== undefined) updateData.booking_policies = input.booking_policies;
    if (input.max_party_size !== undefined) updateData.max_party_size = input.max_party_size;
    if (input.advance_booking_days !== undefined) updateData.advance_booking_days = input.advance_booking_days;
    if (input.booking_window_hours !== undefined) updateData.booking_window_hours = input.booking_window_hours;
    if (input.is_active !== undefined) updateData.is_active = input.is_active;

    // Update restaurant record
    const result = await db.update(restaurantsTable)
      .set(updateData)
      .where(eq(restaurantsTable.id, input.id))
      .returning()
      .execute();

    const restaurant = result[0];
    return {
      ...restaurant,
      opening_hours: restaurant.opening_hours as Record<string, string>,
      booking_policies: restaurant.booking_policies as Record<string, string> || {}
    };
  } catch (error) {
    console.error('Restaurant update failed:', error);
    throw error;
  }
};