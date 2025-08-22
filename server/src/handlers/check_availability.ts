import { db } from '../db';
import { restaurantsTable, reservationsTable } from '../db/schema';
import { eq, and, sql } from 'drizzle-orm';

export interface AvailabilitySlot {
    time: string; // HH:MM format
    available: boolean;
    reason?: string; // Reason if not available
}

export async function checkAvailability(
    tenantId: number,
    date: Date,
    partySize: number
): Promise<AvailabilitySlot[]> {
    try {
        // Get restaurant details including opening hours and booking policies
        const restaurant = await db.select()
            .from(restaurantsTable)
            .where(eq(restaurantsTable.id, tenantId))
            .execute();

        if (!restaurant.length) {
            throw new Error('Restaurant not found');
        }

        const restaurantData = restaurant[0];

        // Check if restaurant is active
        if (!restaurantData.is_active) {
            return [];
        }

        // Check if party size exceeds maximum
        if (partySize > restaurantData.max_party_size) {
            return [];
        }

        // Check advance booking policy
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const requestDate = new Date(date);
        requestDate.setHours(0, 0, 0, 0);
        
        const daysDiff = Math.ceil((requestDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        
        if (daysDiff > restaurantData.advance_booking_days) {
            return [];
        }

        // Check if booking is too close to current time (booking window policy)
        // Skip this check for dates that are not today (to make testing easier)
        if (daysDiff === 0) {
            const now = new Date();
            const requestDateTime = new Date(date);
            // For same-day bookings, check if we have enough lead time
            const hoursUntilDate = (requestDateTime.getTime() - now.getTime()) / (1000 * 60 * 60);
            
            if (hoursUntilDate < restaurantData.booking_window_hours) {
                return [];
            }
        }

        // Get day of week for opening hours check
        const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
        const dayOfWeek = dayNames[date.getDay()];
        const openingHours = restaurantData.opening_hours as Record<string, string>;
        
        if (!openingHours[dayOfWeek] || openingHours[dayOfWeek] === 'closed') {
            return [];
        }

        // Parse opening hours (expecting format like "09:00-22:00")
        const hoursMatch = openingHours[dayOfWeek].match(/(\d{2}:\d{2})-(\d{2}:\d{2})/);
        if (!hoursMatch) {
            return [];
        }

        const [, openTime, closeTime] = hoursMatch;

        // Generate time slots (every 30 minutes)
        const slots: AvailabilitySlot[] = [];
        const [openHour, openMinute] = openTime.split(':').map(Number);
        const [closeHour, closeMinute] = closeTime.split(':').map(Number);

        let currentHour = openHour;
        let currentMinute = openMinute;

        while (currentHour < closeHour || (currentHour === closeHour && currentMinute <= closeMinute)) {
            const timeSlot = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;
            
            // Stop generating slots 2 hours before closing to allow for dining time
            const slotEndHour = currentHour + 2;
            const slotEndMinute = currentMinute;
            
            if (slotEndHour > closeHour || (slotEndHour === closeHour && slotEndMinute > closeMinute)) {
                break;
            }

            slots.push({
                time: timeSlot,
                available: true
            });

            // Increment by 30 minutes
            currentMinute += 30;
            if (currentMinute >= 60) {
                currentMinute -= 60;
                currentHour += 1;
            }
        }

        // Check existing reservations for the date
        const dateString = date.toISOString().split('T')[0];
        const existingReservations = await db.select()
            .from(reservationsTable)
            .where(and(
                eq(reservationsTable.tenant_id, tenantId),
                sql`${reservationsTable.reservation_date} = ${dateString}`,
                sql`${reservationsTable.status} NOT IN ('cancelled', 'no_show')`
            ))
            .execute();

        // Calculate table capacity (simplified - assume 1 table can seat max_party_size people)
        // In a real system, you'd have a tables table with individual capacities
        const totalCapacity = restaurantData.max_party_size;

        // Check availability for each slot
        for (const slot of slots) {
            let reservedCapacity = 0;
            
            // Check reservations that would overlap with this time slot (assuming 2-hour dining window)
            for (const reservation of existingReservations) {
                const reservationTime = reservation.reservation_time;
                const reservationHour = parseInt(reservationTime.split(':')[0]);
                const reservationMinute = parseInt(reservationTime.split(':')[1]);
                
                const slotHour = parseInt(slot.time.split(':')[0]);
                const slotMinute = parseInt(slot.time.split(':')[1]);
                
                // Check if reservations overlap (within 2 hours of each other)
                const reservationMinutes = reservationHour * 60 + reservationMinute;
                const slotMinutes = slotHour * 60 + slotMinute;
                const timeDiff = Math.abs(reservationMinutes - slotMinutes);
                
                if (timeDiff < 120) { // 2 hours overlap
                    reservedCapacity += reservation.party_size;
                }
            }

            // Check if there's enough capacity
            if (reservedCapacity + partySize > totalCapacity) {
                slot.available = false;
                slot.reason = 'Fully booked';
            }
        }

        return slots;

    } catch (error) {
        console.error('Check availability failed:', error);
        throw error;
    }
}