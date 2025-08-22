import { db } from '../db';
import { reservationsTable } from '../db/schema';
import { type Reservation } from '../schema';
import { eq } from 'drizzle-orm';

export async function getReservationByConfirmationCode(confirmationCode: string): Promise<Reservation | null> {
  try {
    const results = await db.select()
      .from(reservationsTable)
      .where(eq(reservationsTable.confirmation_code, confirmationCode))
      .execute();

    if (results.length === 0) {
      return null;
    }

    const reservation = results[0];
    
    // Convert the database result to match the schema types
    return {
      ...reservation,
      reservation_date: new Date(reservation.reservation_date),
      created_at: new Date(reservation.created_at),
      updated_at: new Date(reservation.updated_at)
    };
  } catch (error) {
    console.error('Failed to get reservation by confirmation code:', error);
    throw error;
  }
}