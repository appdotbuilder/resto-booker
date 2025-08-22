import { db } from '../db';
import { restaurantsTable } from '../db/schema';
import { desc } from 'drizzle-orm';
import { type Restaurant, type Pagination } from '../schema';

export const getRestaurants = async (pagination?: Pagination): Promise<Restaurant[]> => {
  try {
    // Set default pagination values if not provided
    const limit = pagination?.limit ?? 20;
    const page = pagination?.page ?? 1;
    const offset = (page - 1) * limit;

    // Build the query with pagination
    let query = db.select()
      .from(restaurantsTable)
      .orderBy(desc(restaurantsTable.created_at))
      .limit(limit)
      .offset(offset);

    const results = await query.execute();

    // Return the results with proper type casting for JSON fields
    return results.map(restaurant => ({
      ...restaurant,
      opening_hours: restaurant.opening_hours as Record<string, string>,
      booking_policies: (restaurant.booking_policies as Record<string, string> | null) || {}
    }));
  } catch (error) {
    console.error('Failed to fetch restaurants:', error);
    throw error;
  }
};