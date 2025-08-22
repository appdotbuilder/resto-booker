import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';
import { z } from 'zod';

// Import all schemas
import {
  createUserInputSchema,
  updateUserInputSchema,
  createRestaurantInputSchema,
  updateRestaurantInputSchema,
  createCustomerProfileInputSchema,
  updateCustomerProfileInputSchema,
  createStaffMemberInputSchema,
  updateStaffMemberInputSchema,
  createReservationInputSchema,
  updateReservationInputSchema,
  getReservationsInputSchema,
  paginationSchema,
} from './schema';

// Import all handlers
import { createUser } from './handlers/create_user';
import { getUsers } from './handlers/get_users';
import { updateUser } from './handlers/update_user';
import { createRestaurant } from './handlers/create_restaurant';
import { getRestaurants } from './handlers/get_restaurants';
import { updateRestaurant } from './handlers/update_restaurant';
import { createCustomerProfile } from './handlers/create_customer_profile';
import { getCustomerProfiles } from './handlers/get_customer_profiles';
import { updateCustomerProfile } from './handlers/update_customer_profile';
import { createStaffMember } from './handlers/create_staff_member';
import { getStaffMembers } from './handlers/get_staff_members';
import { updateStaffMember } from './handlers/update_staff_member';
import { createReservation } from './handlers/create_reservation';
import { getReservations } from './handlers/get_reservations';
import { updateReservation } from './handlers/update_reservation';
import { cancelReservation } from './handlers/cancel_reservation';
import { getUserByFirebaseUid } from './handlers/get_user_by_firebase_uid';
import { getReservationByConfirmationCode } from './handlers/get_reservation_by_confirmation_code';
import { checkAvailability } from './handlers/check_availability';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // User management routes
  createUser: publicProcedure
    .input(createUserInputSchema)
    .mutation(({ input }) => createUser(input)),

  getUsers: publicProcedure
    .input(paginationSchema.optional())
    .query(({ input }) => getUsers(input)),

  updateUser: publicProcedure
    .input(updateUserInputSchema)
    .mutation(({ input }) => updateUser(input)),

  getUserByFirebaseUid: publicProcedure
    .input(z.object({ firebaseUid: z.string() }))
    .query(({ input }) => getUserByFirebaseUid(input.firebaseUid)),

  // Restaurant management routes
  createRestaurant: publicProcedure
    .input(createRestaurantInputSchema)
    .mutation(({ input }) => createRestaurant(input)),

  getRestaurants: publicProcedure
    .input(paginationSchema.optional())
    .query(({ input }) => getRestaurants(input)),

  updateRestaurant: publicProcedure
    .input(updateRestaurantInputSchema)
    .mutation(({ input }) => updateRestaurant(input)),

  // Customer profile management routes
  createCustomerProfile: publicProcedure
    .input(createCustomerProfileInputSchema)
    .mutation(({ input }) => createCustomerProfile(input)),

  getCustomerProfiles: publicProcedure
    .input(z.object({ 
      tenantId: z.number(),
      pagination: paginationSchema.optional()
    }))
    .query(({ input }) => getCustomerProfiles(input.tenantId, input.pagination)),

  updateCustomerProfile: publicProcedure
    .input(updateCustomerProfileInputSchema)
    .mutation(({ input }) => updateCustomerProfile(input)),

  // Staff management routes
  createStaffMember: publicProcedure
    .input(createStaffMemberInputSchema)
    .mutation(({ input }) => createStaffMember(input)),

  getStaffMembers: publicProcedure
    .input(z.object({ tenantId: z.number() }))
    .query(({ input }) => getStaffMembers(input.tenantId)),

  updateStaffMember: publicProcedure
    .input(updateStaffMemberInputSchema)
    .mutation(({ input }) => updateStaffMember(input)),

  // Reservation management routes
  createReservation: publicProcedure
    .input(createReservationInputSchema)
    .mutation(({ input }) => createReservation(input)),

  getReservations: publicProcedure
    .input(getReservationsInputSchema)
    .query(({ input }) => getReservations(input)),

  updateReservation: publicProcedure
    .input(updateReservationInputSchema)
    .mutation(({ input }) => updateReservation(input)),

  cancelReservation: publicProcedure
    .input(z.object({ 
      reservationId: z.number(),
      userId: z.number().optional()
    }))
    .mutation(({ input }) => cancelReservation(input.reservationId, input.userId)),

  getReservationByConfirmationCode: publicProcedure
    .input(z.object({ confirmationCode: z.string() }))
    .query(({ input }) => getReservationByConfirmationCode(input.confirmationCode)),

  // Availability checking
  checkAvailability: publicProcedure
    .input(z.object({
      tenantId: z.number(),
      date: z.coerce.date(),
      partySize: z.number().int().positive()
    }))
    .query(({ input }) => checkAvailability(input.tenantId, input.date, input.partySize)),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();