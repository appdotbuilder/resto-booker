import { db } from '../db';
import { restaurantsTable } from '../db/schema';
import { type CreateRestaurantInput, type Restaurant } from '../schema';

export const createRestaurant = async (input: CreateRestaurantInput): Promise<Restaurant> => {
  try {
    // Insert restaurant record
    const result = await db.insert(restaurantsTable)
      .values({
        name: input.name,
        description: input.description || null,
        email: input.email,
        phone: input.phone,
        address: input.address,
        city: input.city,
        country: input.country,
        timezone: input.timezone,
        opening_hours: input.opening_hours,
        booking_policies: input.booking_policies || {},
        max_party_size: input.max_party_size,
        advance_booking_days: input.advance_booking_days,
        booking_window_hours: input.booking_window_hours
      })
      .returning()
      .execute();

    // Return the result with proper type casting for JSON fields
    const restaurant = result[0];
    return {
      ...restaurant,
      opening_hours: restaurant.opening_hours as Record<string, string>,
      booking_policies: (restaurant.booking_policies || {}) as Record<string, string>
    };
  } catch (error) {
    console.error('Restaurant creation failed:', error);
    throw error;
  }
};