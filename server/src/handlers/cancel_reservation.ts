import { db } from '../db';
import { reservationsTable, customerProfilesTable, usersTable } from '../db/schema';
import { eq, and } from 'drizzle-orm';
import { type Reservation } from '../schema';

export async function cancelReservation(reservationId: number, userId?: number): Promise<Reservation> {
  try {
    // First, get the reservation with customer and user info to validate permissions
    const reservationResult = await db.select({
      reservation: reservationsTable,
      customer: customerProfilesTable,
      user: usersTable
    })
      .from(reservationsTable)
      .innerJoin(customerProfilesTable, eq(reservationsTable.customer_id, customerProfilesTable.id))
      .innerJoin(usersTable, eq(customerProfilesTable.user_id, usersTable.id))
      .where(eq(reservationsTable.id, reservationId))
      .execute();

    if (reservationResult.length === 0) {
      throw new Error('Reservation not found');
    }

    const { reservation, customer, user } = reservationResult[0];

    // Check if reservation is already cancelled
    if (reservation.status === 'cancelled') {
      throw new Error('Reservation is already cancelled');
    }

    // Validate permissions if userId is provided
    if (userId) {
      // Get the user making the request
      const requestingUserResult = await db.select()
        .from(usersTable)
        .where(eq(usersTable.id, userId))
        .execute();

      if (requestingUserResult.length === 0) {
        throw new Error('Invalid user');
      }

      const requestingUser = requestingUserResult[0];

      // Permission check: user can cancel if:
      // 1. They are the customer who made the reservation
      // 2. They are staff/restaurant_owner for the same tenant
      // 3. They are an admin
      const canCancel = 
        requestingUser.id === user.id || // Customer owns the reservation
        requestingUser.role === 'admin' || // Admin can cancel any reservation
        (
          (requestingUser.role === 'restaurant_owner' || requestingUser.role === 'staff') &&
          requestingUser.tenant_id === reservation.tenant_id // Same tenant
        );

      if (!canCancel) {
        throw new Error('Permission denied: You do not have permission to cancel this reservation');
      }
    }

    // Update reservation status to cancelled
    const updatedReservationResult = await db.update(reservationsTable)
      .set({ 
        status: 'cancelled',
        updated_at: new Date()
      })
      .where(eq(reservationsTable.id, reservationId))
      .returning()
      .execute();

    const updatedReservation = updatedReservationResult[0];

    return {
      ...updatedReservation,
      reservation_date: new Date(updatedReservation.reservation_date),
      created_at: new Date(updatedReservation.created_at),
      updated_at: new Date(updatedReservation.updated_at)
    };

  } catch (error) {
    console.error('Reservation cancellation failed:', error);
    throw error;
  }
}