import { 
  serial, 
  text, 
  pgTable, 
  timestamp, 
  integer, 
  boolean, 
  json, 
  pgEnum,
  varchar,
  date,
  time
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const userRoleEnum = pgEnum('user_role', ['admin', 'restaurant_owner', 'staff', 'customer']);
export const reservationStatusEnum = pgEnum('reservation_status', ['pending', 'confirmed', 'cancelled', 'completed', 'no_show']);
export const languageEnum = pgEnum('language', ['en', 'it']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  firebase_uid: varchar('firebase_uid', { length: 255 }).notNull().unique(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  role: userRoleEnum('role').notNull(),
  tenant_id: integer('tenant_id'), // Nullable - null for admin users
  first_name: varchar('first_name', { length: 100 }).notNull(),
  last_name: varchar('last_name', { length: 100 }).notNull(),
  phone: varchar('phone', { length: 20 }),
  preferred_language: languageEnum('preferred_language').notNull().default('en'),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Restaurants table (tenants)
export const restaurantsTable = pgTable('restaurants', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  description: text('description'),
  email: varchar('email', { length: 255 }).notNull(),
  phone: varchar('phone', { length: 20 }).notNull(),
  address: text('address').notNull(),
  city: varchar('city', { length: 100 }).notNull(),
  country: varchar('country', { length: 100 }).notNull(),
  timezone: varchar('timezone', { length: 50 }).notNull(),
  opening_hours: json('opening_hours').notNull(), // JSON object with day -> hours mapping
  booking_policies: json('booking_policies'), // JSON object with policies
  max_party_size: integer('max_party_size').notNull().default(8),
  advance_booking_days: integer('advance_booking_days').notNull().default(30),
  booking_window_hours: integer('booking_window_hours').notNull().default(2),
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Customer profiles table
export const customerProfilesTable = pgTable('customer_profiles', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  tenant_id: integer('tenant_id').notNull(),
  notes: text('notes'),
  preferences: json('preferences'), // JSON object with dietary preferences, etc.
  total_reservations: integer('total_reservations').notNull().default(0),
  no_show_count: integer('no_show_count').notNull().default(0),
  vip_status: boolean('vip_status').notNull().default(false),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Staff members table
export const staffMembersTable = pgTable('staff_members', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  tenant_id: integer('tenant_id').notNull(),
  position: varchar('position', { length: 100 }).notNull(),
  permissions: json('permissions').notNull(), // Array of permission strings
  is_active: boolean('is_active').notNull().default(true),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Reservations table
export const reservationsTable = pgTable('reservations', {
  id: serial('id').primaryKey(),
  tenant_id: integer('tenant_id').notNull(),
  customer_id: integer('customer_id').notNull(),
  reservation_date: date('reservation_date').notNull(),
  reservation_time: time('reservation_time').notNull(),
  party_size: integer('party_size').notNull(),
  status: reservationStatusEnum('status').notNull().default('pending'),
  customer_name: varchar('customer_name', { length: 200 }).notNull(),
  customer_email: varchar('customer_email', { length: 255 }).notNull(),
  customer_phone: varchar('customer_phone', { length: 20 }).notNull(),
  special_requests: text('special_requests'),
  internal_notes: text('internal_notes'),
  table_number: varchar('table_number', { length: 20 }),
  confirmation_code: varchar('confirmation_code', { length: 50 }).notNull().unique(),
  created_by: integer('created_by'), // User ID who created the reservation
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(usersTable, ({ one, many }) => ({
  restaurant: one(restaurantsTable, {
    fields: [usersTable.tenant_id],
    references: [restaurantsTable.id],
  }),
  customerProfile: many(customerProfilesTable),
  staffMember: one(staffMembersTable),
  createdReservations: many(reservationsTable, {
    relationName: 'created_by_user',
  }),
}));

export const restaurantsRelations = relations(restaurantsTable, ({ many }) => ({
  users: many(usersTable),
  customerProfiles: many(customerProfilesTable),
  staffMembers: many(staffMembersTable),
  reservations: many(reservationsTable),
}));

export const customerProfilesRelations = relations(customerProfilesTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [customerProfilesTable.user_id],
    references: [usersTable.id],
  }),
  restaurant: one(restaurantsTable, {
    fields: [customerProfilesTable.tenant_id],
    references: [restaurantsTable.id],
  }),
  reservations: many(reservationsTable),
}));

export const staffMembersRelations = relations(staffMembersTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [staffMembersTable.user_id],
    references: [usersTable.id],
  }),
  restaurant: one(restaurantsTable, {
    fields: [staffMembersTable.tenant_id],
    references: [restaurantsTable.id],
  }),
}));

export const reservationsRelations = relations(reservationsTable, ({ one }) => ({
  customer: one(customerProfilesTable, {
    fields: [reservationsTable.customer_id],
    references: [customerProfilesTable.id],
  }),
  restaurant: one(restaurantsTable, {
    fields: [reservationsTable.tenant_id],
    references: [restaurantsTable.id],
  }),
  createdByUser: one(usersTable, {
    fields: [reservationsTable.created_by],
    references: [usersTable.id],
    relationName: 'created_by_user',
  }),
}));

// TypeScript types for the table schemas
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;

export type Restaurant = typeof restaurantsTable.$inferSelect;
export type NewRestaurant = typeof restaurantsTable.$inferInsert;

export type CustomerProfile = typeof customerProfilesTable.$inferSelect;
export type NewCustomerProfile = typeof customerProfilesTable.$inferInsert;

export type StaffMember = typeof staffMembersTable.$inferSelect;
export type NewStaffMember = typeof staffMembersTable.$inferInsert;

export type Reservation = typeof reservationsTable.$inferSelect;
export type NewReservation = typeof reservationsTable.$inferInsert;

// Export all tables and relations for proper query building
export const tables = {
  users: usersTable,
  restaurants: restaurantsTable,
  customerProfiles: customerProfilesTable,
  staffMembers: staffMembersTable,
  reservations: reservationsTable,
};