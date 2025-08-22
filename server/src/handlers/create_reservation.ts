import { db } from '../db';
import { reservationsTable, customerProfilesTable, restaurantsTable } from '../db/schema';
import { type CreateReservationInput, type Reservation } from '../schema';
import { eq, and } from 'drizzle-orm';
import { randomBytes } from 'crypto';

// Generate a unique confirmation code
function generateConfirmationCode(): string {
  return randomBytes(4).toString('hex').toUpperCase();
}

export async function createReservation(input: CreateReservationInput): Promise<Reservation> {
  try {
    // Verify that the customer profile exists and belongs to the correct tenant
    const customerProfile = await db.select()
      .from(customerProfilesTable)
      .where(
        and(
          eq(customerProfilesTable.id, input.customer_id),
          eq(customerProfilesTable.tenant_id, input.tenant_id)
        )
      )
      .limit(1)
      .execute();

    if (customerProfile.length === 0) {
      throw new Error('Customer profile not found or does not belong to this restaurant');
    }

    // Verify that the restaurant exists and is active
    const restaurant = await db.select()
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, input.tenant_id))
      .limit(1)
      .execute();

    if (restaurant.length === 0 || !restaurant[0].is_active) {
      throw new Error('Restaurant not found or is inactive');
    }

    // Validate party size against restaurant's maximum
    if (input.party_size > restaurant[0].max_party_size) {
      throw new Error(`Party size exceeds maximum allowed (${restaurant[0].max_party_size})`);
    }

    // Generate unique confirmation code
    let confirmationCode = generateConfirmationCode();
    
    // Ensure confirmation code is unique (retry if collision)
    let attempts = 0;
    while (attempts < 5) {
      const existingReservation = await db.select()
        .from(reservationsTable)
        .where(eq(reservationsTable.confirmation_code, confirmationCode))
        .limit(1)
        .execute();
      
      if (existingReservation.length === 0) {
        break;
      }
      
      confirmationCode = generateConfirmationCode();
      attempts++;
    }

    if (attempts >= 5) {
      throw new Error('Failed to generate unique confirmation code');
    }

    // Create the reservation
    const result = await db.insert(reservationsTable)
      .values({
        tenant_id: input.tenant_id,
        customer_id: input.customer_id,
        reservation_date: input.reservation_date.toISOString().split('T')[0], // Convert Date to YYYY-MM-DD string
        reservation_time: input.reservation_time,
        party_size: input.party_size,
        status: 'pending',
        customer_name: input.customer_name,
        customer_email: input.customer_email,
        customer_phone: input.customer_phone,
        special_requests: input.special_requests || null,
        internal_notes: input.internal_notes || null,
        table_number: null,
        confirmation_code: confirmationCode,
        created_by: input.created_by || null
      })
      .returning()
      .execute();

    const reservation = result[0];

    // Update customer profile total reservations count
    await db.update(customerProfilesTable)
      .set({ 
        total_reservations: customerProfile[0].total_reservations + 1,
        updated_at: new Date()
      })
      .where(eq(customerProfilesTable.id, input.customer_id))
      .execute();

    // Convert date string back to Date object and time to HH:MM format to match schema expectation
    return {
      ...reservation,
      reservation_date: new Date(reservation.reservation_date),
      reservation_time: reservation.reservation_time.substring(0, 5) // Convert "19:30:00" to "19:30"
    };
  } catch (error) {
    console.error('Reservation creation failed:', error);
    throw error;
  }
}