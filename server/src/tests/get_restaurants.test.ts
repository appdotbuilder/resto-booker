import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { restaurantsTable } from '../db/schema';
import { type Pagination, type CreateRestaurantInput } from '../schema';
import { getRestaurants } from '../handlers/get_restaurants';

// Test restaurant data
const testRestaurant1: CreateRestaurantInput = {
  name: 'Test Restaurant 1',
  description: 'A cozy Italian restaurant',
  email: 'test1@restaurant.com',
  phone: '123-456-7890',
  address: '123 Main St',
  city: 'New York',
  country: 'USA',
  timezone: 'America/New_York',
  opening_hours: {
    monday: '9:00-22:00',
    tuesday: '9:00-22:00',
    wednesday: '9:00-22:00',
    thursday: '9:00-22:00',
    friday: '9:00-23:00',
    saturday: '10:00-23:00',
    sunday: '10:00-21:00'
  },
  booking_policies: {
    cancellation_hours: '24',
    deposit_required: 'false'
  },
  max_party_size: 8,
  advance_booking_days: 30,
  booking_window_hours: 2
};

const testRestaurant2: CreateRestaurantInput = {
  name: 'Test Restaurant 2',
  description: 'Modern fusion cuisine',
  email: 'test2@restaurant.com',
  phone: '234-567-8901',
  address: '456 Oak Ave',
  city: 'Los Angeles',
  country: 'USA',
  timezone: 'America/Los_Angeles',
  opening_hours: {
    monday: '11:00-22:00',
    tuesday: '11:00-22:00',
    wednesday: '11:00-22:00',
    thursday: '11:00-22:00',
    friday: '11:00-23:00',
    saturday: '10:00-23:00',
    sunday: 'closed'
  },
  max_party_size: 12,
  advance_booking_days: 45,
  booking_window_hours: 3
};

const testRestaurant3: CreateRestaurantInput = {
  name: 'Test Restaurant 3',
  email: 'test3@restaurant.com',
  phone: '345-678-9012',
  address: '789 Pine St',
  city: 'Chicago',
  country: 'USA',
  timezone: 'America/Chicago',
  opening_hours: {
    monday: '8:00-21:00',
    tuesday: '8:00-21:00',
    wednesday: '8:00-21:00',
    thursday: '8:00-21:00',
    friday: '8:00-22:00',
    saturday: '9:00-22:00',
    sunday: '9:00-20:00'
  },
  max_party_size: 6,
  advance_booking_days: 21,
  booking_window_hours: 1
};

describe('getRestaurants', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no restaurants exist', async () => {
    const result = await getRestaurants();

    expect(result).toEqual([]);
  });

  it('should return all restaurants without pagination', async () => {
    // Create test restaurants individually to ensure different timestamps
    await db.insert(restaurantsTable).values([testRestaurant1]).execute();
    await new Promise(resolve => setTimeout(resolve, 10));
    await db.insert(restaurantsTable).values([testRestaurant2]).execute();  
    await new Promise(resolve => setTimeout(resolve, 10));
    await db.insert(restaurantsTable).values([testRestaurant3]).execute();

    const result = await getRestaurants();

    expect(result).toHaveLength(3);
    expect(result[0].name).toEqual('Test Restaurant 3'); // Most recent first due to desc order
    expect(result[1].name).toEqual('Test Restaurant 2');
    expect(result[2].name).toEqual('Test Restaurant 1');
  });

  it('should apply default pagination when no parameters provided', async () => {
    // Create multiple restaurants
    const restaurants = Array.from({ length: 25 }, (_, i) => ({
      ...testRestaurant1,
      name: `Restaurant ${i + 1}`,
      email: `restaurant${i + 1}@test.com`
    }));

    await db.insert(restaurantsTable).values(restaurants).execute();

    const result = await getRestaurants();

    expect(result).toHaveLength(20); // Default limit of 20
  });

  it('should apply pagination correctly with custom limit', async () => {
    // Create test restaurants individually to ensure different timestamps
    await db.insert(restaurantsTable).values([testRestaurant1]).execute();
    await new Promise(resolve => setTimeout(resolve, 10));
    await db.insert(restaurantsTable).values([testRestaurant2]).execute();
    await new Promise(resolve => setTimeout(resolve, 10));
    await db.insert(restaurantsTable).values([testRestaurant3]).execute();

    const pagination: Pagination = { page: 1, limit: 2 };
    const result = await getRestaurants(pagination);

    expect(result).toHaveLength(2);
    expect(result[0].name).toEqual('Test Restaurant 3'); // Most recent first
    expect(result[1].name).toEqual('Test Restaurant 2');
  });

  it('should apply pagination correctly with page offset', async () => {
    // Create test restaurants individually to ensure different timestamps
    await db.insert(restaurantsTable).values([testRestaurant1]).execute();
    await new Promise(resolve => setTimeout(resolve, 10));
    await db.insert(restaurantsTable).values([testRestaurant2]).execute();
    await new Promise(resolve => setTimeout(resolve, 10));
    await db.insert(restaurantsTable).values([testRestaurant3]).execute();

    const pagination: Pagination = { page: 2, limit: 2 };
    const result = await getRestaurants(pagination);

    expect(result).toHaveLength(1);
    expect(result[0].name).toEqual('Test Restaurant 1'); // Last remaining item
  });

  it('should return empty array when page is beyond available data', async () => {
    // Create only one restaurant
    await db.insert(restaurantsTable).values([testRestaurant1]).execute();

    const pagination: Pagination = { page: 5, limit: 10 };
    const result = await getRestaurants(pagination);

    expect(result).toEqual([]);
  });

  it('should return restaurants ordered by created_at descending', async () => {
    // Insert restaurants with small delays to ensure different timestamps
    await db.insert(restaurantsTable).values([testRestaurant1]).execute();
    await new Promise(resolve => setTimeout(resolve, 10));
    
    await db.insert(restaurantsTable).values([testRestaurant2]).execute();
    await new Promise(resolve => setTimeout(resolve, 10));
    
    await db.insert(restaurantsTable).values([testRestaurant3]).execute();

    const result = await getRestaurants();

    expect(result).toHaveLength(3);
    // Most recently created should be first
    expect(result[0].name).toEqual('Test Restaurant 3');
    expect(result[1].name).toEqual('Test Restaurant 2');
    expect(result[2].name).toEqual('Test Restaurant 1');
    
    // Verify timestamps are in descending order
    expect(result[0].created_at >= result[1].created_at).toBe(true);
    expect(result[1].created_at >= result[2].created_at).toBe(true);
  });

  it('should include all restaurant fields in response', async () => {
    await db.insert(restaurantsTable).values([testRestaurant1]).execute();

    const result = await getRestaurants();

    expect(result).toHaveLength(1);
    const restaurant = result[0];

    // Verify all required fields are present
    expect(restaurant.id).toBeDefined();
    expect(restaurant.name).toEqual('Test Restaurant 1');
    expect(restaurant.description).toEqual('A cozy Italian restaurant');
    expect(restaurant.email).toEqual('test1@restaurant.com');
    expect(restaurant.phone).toEqual('123-456-7890');
    expect(restaurant.address).toEqual('123 Main St');
    expect(restaurant.city).toEqual('New York');
    expect(restaurant.country).toEqual('USA');
    expect(restaurant.timezone).toEqual('America/New_York');
    expect(restaurant.opening_hours).toEqual(testRestaurant1.opening_hours);
    expect(restaurant.booking_policies).toEqual(testRestaurant1.booking_policies || {});
    expect(restaurant.max_party_size).toEqual(8);
    expect(restaurant.advance_booking_days).toEqual(30);
    expect(restaurant.booking_window_hours).toEqual(2);
    expect(restaurant.is_active).toBe(true);
    expect(restaurant.created_at).toBeInstanceOf(Date);
    expect(restaurant.updated_at).toBeInstanceOf(Date);
  });

  it('should handle partial pagination parameters', async () => {
    // Create test restaurants individually to ensure different timestamps
    await db.insert(restaurantsTable).values([testRestaurant1]).execute();
    await new Promise(resolve => setTimeout(resolve, 10));
    await db.insert(restaurantsTable).values([testRestaurant2]).execute();
    await new Promise(resolve => setTimeout(resolve, 10));
    await db.insert(restaurantsTable).values([testRestaurant3]).execute();

    // Test with only limit specified
    const resultWithLimit = await getRestaurants({ limit: 2, page: 1 });
    expect(resultWithLimit).toHaveLength(2);

    // Test with only page specified
    const resultWithPage = await getRestaurants({ page: 2, limit: 20 });
    expect(resultWithPage).toHaveLength(0); // Only 3 restaurants, page 2 with limit 20 is empty
  });
});