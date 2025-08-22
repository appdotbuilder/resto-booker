import { db } from '../db';
import { reservationsTable } from '../db/schema';
import { type UpdateReservationInput, type Reservation } from '../schema';
import { eq } from 'drizzle-orm';

export const updateReservation = async (input: UpdateReservationInput): Promise<Reservation> => {
  try {
    // Build update object with only provided fields
    const updateData: any = {};
    
    if (input.reservation_date !== undefined) {
      updateData.reservation_date = input.reservation_date.toISOString().split('T')[0]; // Convert Date to YYYY-MM-DD string
    }
    
    if (input.reservation_time !== undefined) {
      // Ensure time is in HH:MM:SS format for database
      updateData.reservation_time = input.reservation_time.includes(':00') ? input.reservation_time : `${input.reservation_time}:00`;
    }
    
    if (input.party_size !== undefined) {
      updateData.party_size = input.party_size;
    }
    
    if (input.status !== undefined) {
      updateData.status = input.status;
    }
    
    if (input.customer_name !== undefined) {
      updateData.customer_name = input.customer_name;
    }
    
    if (input.customer_email !== undefined) {
      updateData.customer_email = input.customer_email;
    }
    
    if (input.customer_phone !== undefined) {
      updateData.customer_phone = input.customer_phone;
    }
    
    if (input.special_requests !== undefined) {
      updateData.special_requests = input.special_requests;
    }
    
    if (input.internal_notes !== undefined) {
      updateData.internal_notes = input.internal_notes;
    }
    
    if (input.table_number !== undefined) {
      updateData.table_number = input.table_number;
    }

    // Always update the updated_at timestamp
    updateData.updated_at = new Date();

    // Update the reservation
    const result = await db.update(reservationsTable)
      .set(updateData)
      .where(eq(reservationsTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error(`Reservation with id ${input.id} not found`);
    }

    // Convert database string formats back to expected types
    const reservation = result[0];
    return {
      ...reservation,
      reservation_date: new Date(reservation.reservation_date + 'T00:00:00.000Z'), // Convert YYYY-MM-DD to Date
    };
  } catch (error) {
    console.error('Reservation update failed:', error);
    throw error;
  }
};