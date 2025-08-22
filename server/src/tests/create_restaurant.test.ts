import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { restaurantsTable } from '../db/schema';
import { type CreateRestaurantInput } from '../schema';
import { createRestaurant } from '../handlers/create_restaurant';
import { eq } from 'drizzle-orm';

// Test input with all required fields
const testInput: CreateRestaurantInput = {
  name: 'Test Restaurant',
  description: 'A lovely test restaurant',
  email: 'test@restaurant.com',
  phone: '+1234567890',
  address: '123 Test Street',
  city: 'Test City',
  country: 'Test Country',
  timezone: 'America/New_York',
  opening_hours: {
    'monday': '09:00-22:00',
    'tuesday': '09:00-22:00',
    'wednesday': '09:00-22:00',
    'thursday': '09:00-22:00',
    'friday': '09:00-23:00',
    'saturday': '09:00-23:00',
    'sunday': '10:00-21:00'
  },
  booking_policies: {
    'cancellation_hours': '24',
    'deposit_required': 'false'
  },
  max_party_size: 12,
  advance_booking_days: 60,
  booking_window_hours: 3
};

// Minimal required input (no optional fields)
const minimalInput: CreateRestaurantInput = {
  name: 'Minimal Restaurant',
  email: 'minimal@restaurant.com',
  phone: '+0987654321',
  address: '456 Minimal Ave',
  city: 'Minimal City',
  country: 'Minimal Country',
  timezone: 'Europe/Rome',
  opening_hours: {
    'monday': '12:00-22:00',
    'tuesday': 'closed'
  },
  max_party_size: 6,
  advance_booking_days: 14,
  booking_window_hours: 1
};

describe('createRestaurant', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a restaurant with all fields', async () => {
    const result = await createRestaurant(testInput);

    // Validate all returned fields
    expect(result.name).toEqual('Test Restaurant');
    expect(result.description).toEqual('A lovely test restaurant');
    expect(result.email).toEqual('test@restaurant.com');
    expect(result.phone).toEqual('+1234567890');
    expect(result.address).toEqual('123 Test Street');
    expect(result.city).toEqual('Test City');
    expect(result.country).toEqual('Test Country');
    expect(result.timezone).toEqual('America/New_York');
    expect(result.opening_hours).toEqual(testInput.opening_hours);
    expect(result.booking_policies).toEqual(testInput.booking_policies!);
    expect(result.max_party_size).toEqual(12);
    expect(result.advance_booking_days).toEqual(60);
    expect(result.booking_window_hours).toEqual(3);
    expect(result.is_active).toBe(true);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should create a restaurant with minimal required fields', async () => {
    const result = await createRestaurant(minimalInput);

    // Validate required fields
    expect(result.name).toEqual('Minimal Restaurant');
    expect(result.description).toBeNull();
    expect(result.email).toEqual('minimal@restaurant.com');
    expect(result.phone).toEqual('+0987654321');
    expect(result.address).toEqual('456 Minimal Ave');
    expect(result.city).toEqual('Minimal City');
    expect(result.country).toEqual('Minimal Country');
    expect(result.timezone).toEqual('Europe/Rome');
    expect(result.opening_hours).toEqual(minimalInput.opening_hours);
    expect(result.booking_policies).toEqual({});
    expect(result.max_party_size).toEqual(6);
    expect(result.advance_booking_days).toEqual(14);
    expect(result.booking_window_hours).toEqual(1);
    expect(result.is_active).toBe(true);
    expect(result.id).toBeDefined();
  });

  it('should save restaurant to database', async () => {
    const result = await createRestaurant(testInput);

    // Query database directly to verify persistence
    const restaurants = await db.select()
      .from(restaurantsTable)
      .where(eq(restaurantsTable.id, result.id))
      .execute();

    expect(restaurants).toHaveLength(1);
    const savedRestaurant = restaurants[0];
    
    expect(savedRestaurant.name).toEqual('Test Restaurant');
    expect(savedRestaurant.description).toEqual('A lovely test restaurant');
    expect(savedRestaurant.email).toEqual('test@restaurant.com');
    expect(savedRestaurant.phone).toEqual('+1234567890');
    expect(savedRestaurant.address).toEqual('123 Test Street');
    expect(savedRestaurant.city).toEqual('Test City');
    expect(savedRestaurant.country).toEqual('Test Country');
    expect(savedRestaurant.timezone).toEqual('America/New_York');
    expect(savedRestaurant.opening_hours).toEqual(testInput.opening_hours);
    expect(savedRestaurant.booking_policies).toEqual(testInput.booking_policies!);
    expect(savedRestaurant.max_party_size).toEqual(12);
    expect(savedRestaurant.advance_booking_days).toEqual(60);
    expect(savedRestaurant.booking_window_hours).toEqual(3);
    expect(savedRestaurant.is_active).toBe(true);
    expect(savedRestaurant.created_at).toBeInstanceOf(Date);
    expect(savedRestaurant.updated_at).toBeInstanceOf(Date);
  });

  it('should handle complex opening hours and policies', async () => {
    const complexInput: CreateRestaurantInput = {
      name: 'Complex Restaurant',
      email: 'complex@restaurant.com',
      phone: '+5555555555',
      address: '789 Complex Blvd',
      city: 'Complex City',
      country: 'Complex Country',
      timezone: 'Asia/Tokyo',
      opening_hours: {
        'monday': '11:30-14:30,18:00-22:00',
        'tuesday': '11:30-14:30,18:00-22:00',
        'wednesday': 'closed',
        'thursday': '18:00-22:00',
        'friday': '11:30-14:30,18:00-23:00',
        'saturday': '11:30-15:00,17:30-23:00',
        'sunday': '11:30-15:00'
      },
      booking_policies: {
        'cancellation_hours': '48',
        'deposit_required': 'true',
        'deposit_amount': '50',
        'no_show_policy': 'charge_full',
        'special_dietary_notice': '72',
        'group_booking_min': '8'
      },
      max_party_size: 20,
      advance_booking_days: 90,
      booking_window_hours: 4
    };

    const result = await createRestaurant(complexInput);

    expect(result.opening_hours).toEqual(complexInput.opening_hours);
    expect(result.booking_policies).toEqual(complexInput.booking_policies!);
    expect(result.max_party_size).toEqual(20);
    expect(result.advance_booking_days).toEqual(90);
    expect(result.booking_window_hours).toEqual(4);
  });

  it('should allow multiple restaurants with same name and email', async () => {
    // Create first restaurant
    const result1 = await createRestaurant(testInput);

    // Create second restaurant with same name and email (should succeed)
    const duplicateInput = { ...testInput };
    const result2 = await createRestaurant(duplicateInput);

    expect(result1.name).toEqual(result2.name);
    expect(result1.email).toEqual(result2.email);
    expect(result1.id).not.toEqual(result2.id);
  });

  it('should handle default values correctly', async () => {
    const result = await createRestaurant(minimalInput);

    // Verify defaults are applied
    expect(result.is_active).toBe(true);
    expect(result.booking_policies).toEqual({});
    expect(result.description).toBeNull();
  });
});