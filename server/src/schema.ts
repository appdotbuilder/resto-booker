import { z } from 'zod';

// User roles enum
export const userRoleSchema = z.enum(['admin', 'restaurant_owner', 'staff', 'customer']);
export type UserRole = z.infer<typeof userRoleSchema>;

// Reservation status enum
export const reservationStatusSchema = z.enum(['pending', 'confirmed', 'cancelled', 'completed', 'no_show']);
export type ReservationStatus = z.infer<typeof reservationStatusSchema>;

// Language enum for i18n
export const languageSchema = z.enum(['en', 'it']);
export type Language = z.infer<typeof languageSchema>;

// User schema
export const userSchema = z.object({
  id: z.number(),
  firebase_uid: z.string(),
  email: z.string().email(),
  role: userRoleSchema,
  tenant_id: z.number().nullable(), // Null for admin users, required for restaurant_owner/staff
  first_name: z.string(),
  last_name: z.string(),
  phone: z.string().nullable(),
  preferred_language: languageSchema,
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// Restaurant schema
export const restaurantSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  email: z.string().email(),
  phone: z.string(),
  address: z.string(),
  city: z.string(),
  country: z.string(),
  timezone: z.string(),
  opening_hours: z.record(z.string()), // JSON object with day -> hours mapping
  booking_policies: z.record(z.string()), // JSON object with policies
  max_party_size: z.number().int(),
  advance_booking_days: z.number().int(),
  booking_window_hours: z.number().int(),
  is_active: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Restaurant = z.infer<typeof restaurantSchema>;

// Customer Profile schema
export const customerProfileSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  tenant_id: z.number(),
  notes: z.string().nullable(),
  preferences: z.record(z.string()).nullable(), // JSON object with dietary preferences, etc.
  total_reservations: z.number().int(),
  no_show_count: z.number().int(),
  vip_status: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type CustomerProfile = z.infer<typeof customerProfileSchema>;

// Staff Member schema
export const staffMemberSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  tenant_id: z.number(),
  position: z.string(),
  permissions: z.array(z.string()), // Array of permission strings
  is_active: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type StaffMember = z.infer<typeof staffMemberSchema>;

// Reservation schema
export const reservationSchema = z.object({
  id: z.number(),
  tenant_id: z.number(),
  customer_id: z.number(),
  reservation_date: z.coerce.date(),
  reservation_time: z.string(), // Time in HH:MM format
  party_size: z.number().int(),
  status: reservationStatusSchema,
  customer_name: z.string(),
  customer_email: z.string().email(),
  customer_phone: z.string(),
  special_requests: z.string().nullable(),
  internal_notes: z.string().nullable(),
  table_number: z.string().nullable(),
  confirmation_code: z.string(),
  created_by: z.number().nullable(), // User ID who created the reservation
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Reservation = z.infer<typeof reservationSchema>;

// Input schemas for creating/updating entities

// Create user input
export const createUserInputSchema = z.object({
  firebase_uid: z.string(),
  email: z.string().email(),
  role: userRoleSchema,
  tenant_id: z.number().optional(),
  first_name: z.string(),
  last_name: z.string(),
  phone: z.string().optional(),
  preferred_language: languageSchema.default('en')
});

export type CreateUserInput = z.infer<typeof createUserInputSchema>;

// Update user input
export const updateUserInputSchema = z.object({
  id: z.number(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  phone: z.string().nullable().optional(),
  preferred_language: languageSchema.optional()
});

export type UpdateUserInput = z.infer<typeof updateUserInputSchema>;

// Create restaurant input
export const createRestaurantInputSchema = z.object({
  name: z.string(),
  description: z.string().optional(),
  email: z.string().email(),
  phone: z.string(),
  address: z.string(),
  city: z.string(),
  country: z.string(),
  timezone: z.string(),
  opening_hours: z.record(z.string()),
  booking_policies: z.record(z.string()).optional(),
  max_party_size: z.number().int().positive(),
  advance_booking_days: z.number().int().positive(),
  booking_window_hours: z.number().int().positive()
});

export type CreateRestaurantInput = z.infer<typeof createRestaurantInputSchema>;

// Update restaurant input
export const updateRestaurantInputSchema = z.object({
  id: z.number(),
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  country: z.string().optional(),
  timezone: z.string().optional(),
  opening_hours: z.record(z.string()).optional(),
  booking_policies: z.record(z.string()).optional(),
  max_party_size: z.number().int().positive().optional(),
  advance_booking_days: z.number().int().positive().optional(),
  booking_window_hours: z.number().int().positive().optional(),
  is_active: z.boolean().optional()
});

export type UpdateRestaurantInput = z.infer<typeof updateRestaurantInputSchema>;

// Create customer profile input
export const createCustomerProfileInputSchema = z.object({
  user_id: z.number(),
  tenant_id: z.number(),
  notes: z.string().optional(),
  preferences: z.record(z.string()).optional(),
  vip_status: z.boolean().default(false)
});

export type CreateCustomerProfileInput = z.infer<typeof createCustomerProfileInputSchema>;

// Update customer profile input
export const updateCustomerProfileInputSchema = z.object({
  id: z.number(),
  notes: z.string().nullable().optional(),
  preferences: z.record(z.string()).nullable().optional(),
  vip_status: z.boolean().optional()
});

export type UpdateCustomerProfileInput = z.infer<typeof updateCustomerProfileInputSchema>;

// Create staff member input
export const createStaffMemberInputSchema = z.object({
  user_id: z.number(),
  tenant_id: z.number(),
  position: z.string(),
  permissions: z.array(z.string())
});

export type CreateStaffMemberInput = z.infer<typeof createStaffMemberInputSchema>;

// Update staff member input
export const updateStaffMemberInputSchema = z.object({
  id: z.number(),
  position: z.string().optional(),
  permissions: z.array(z.string()).optional(),
  is_active: z.boolean().optional()
});

export type UpdateStaffMemberInput = z.infer<typeof updateStaffMemberInputSchema>;

// Create reservation input
export const createReservationInputSchema = z.object({
  tenant_id: z.number(),
  customer_id: z.number(),
  reservation_date: z.coerce.date(),
  reservation_time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/), // HH:MM format
  party_size: z.number().int().positive(),
  customer_name: z.string(),
  customer_email: z.string().email(),
  customer_phone: z.string(),
  special_requests: z.string().optional(),
  internal_notes: z.string().optional(),
  created_by: z.number().optional()
});

export type CreateReservationInput = z.infer<typeof createReservationInputSchema>;

// Update reservation input
export const updateReservationInputSchema = z.object({
  id: z.number(),
  reservation_date: z.coerce.date().optional(),
  reservation_time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/).optional(),
  party_size: z.number().int().positive().optional(),
  status: reservationStatusSchema.optional(),
  customer_name: z.string().optional(),
  customer_email: z.string().email().optional(),
  customer_phone: z.string().optional(),
  special_requests: z.string().nullable().optional(),
  internal_notes: z.string().nullable().optional(),
  table_number: z.string().nullable().optional()
});

export type UpdateReservationInput = z.infer<typeof updateReservationInputSchema>;

// Query schemas for filtering and pagination
export const paginationSchema = z.object({
  page: z.number().int().positive().default(1),
  limit: z.number().int().positive().max(100).default(20)
});

export type Pagination = z.infer<typeof paginationSchema>;

export const reservationFiltersSchema = z.object({
  tenant_id: z.number(),
  date_from: z.coerce.date().optional(),
  date_to: z.coerce.date().optional(),
  status: reservationStatusSchema.optional(),
  customer_id: z.number().optional()
});

export type ReservationFilters = z.infer<typeof reservationFiltersSchema>;

export const getReservationsInputSchema = paginationSchema.merge(reservationFiltersSchema);
export type GetReservationsInput = z.infer<typeof getReservationsInputSchema>;