import { db } from '../db';
import { reservationsTable } from '../db/schema';
import { type GetReservationsInput, type Reservation } from '../schema';
import { eq, and, gte, lte, desc, type SQL } from 'drizzle-orm';

export const getReservations = async (input: GetReservationsInput): Promise<Reservation[]> => {
  try {
    // Build conditions array for filtering
    const conditions: SQL<unknown>[] = [];

    // Enforce tenant isolation (always required)
    conditions.push(eq(reservationsTable.tenant_id, input.tenant_id));

    // Apply optional date range filters
    if (input.date_from) {
      conditions.push(gte(reservationsTable.reservation_date, input.date_from.toISOString().split('T')[0]));
    }

    if (input.date_to) {
      conditions.push(lte(reservationsTable.reservation_date, input.date_to.toISOString().split('T')[0]));
    }

    // Apply optional status filter
    if (input.status) {
      conditions.push(eq(reservationsTable.status, input.status));
    }

    // Apply optional customer filter
    if (input.customer_id) {
      conditions.push(eq(reservationsTable.customer_id, input.customer_id));
    }

    // Build the complete query in one go
    const offset = (input.page - 1) * input.limit;
    
    const results = await db
      .select()
      .from(reservationsTable)
      .where(and(...conditions))
      .orderBy(desc(reservationsTable.reservation_date), desc(reservationsTable.reservation_time))
      .limit(input.limit)
      .offset(offset)
      .execute();

    // Convert string dates back to Date objects and return
    return results.map(reservation => ({
      ...reservation,
      reservation_date: new Date(reservation.reservation_date + 'T00:00:00.000Z'),
      created_at: new Date(reservation.created_at),
      updated_at: new Date(reservation.updated_at)
    }));
  } catch (error) {
    console.error('Get reservations failed:', error);
    throw error;
  }
};