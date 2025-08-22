import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable, staffMembersTable } from '../db/schema';
import { getStaffMembers } from '../handlers/get_staff_members';

describe('getStaffMembers', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return all staff members for a specific tenant', async () => {
    // Create restaurant
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'test@restaurant.com',
        phone: '+1234567890',
        address: '123 Test St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { monday: '09:00-22:00' },
        max_party_size: 8,
        advance_booking_days: 30,
        booking_window_hours: 2
      })
      .returning()
      .execute();
    
    const tenantId = restaurant[0].id;

    // Create users
    const users = await db.insert(usersTable)
      .values([
        {
          firebase_uid: 'staff1_uid',
          email: 'staff1@test.com',
          role: 'staff',
          tenant_id: tenantId,
          first_name: 'John',
          last_name: 'Doe',
          phone: '+1111111111',
          preferred_language: 'en'
        },
        {
          firebase_uid: 'staff2_uid',
          email: 'staff2@test.com',
          role: 'staff',
          tenant_id: tenantId,
          first_name: 'Jane',
          last_name: 'Smith',
          phone: '+2222222222',
          preferred_language: 'it'
        }
      ])
      .returning()
      .execute();

    // Create staff members
    await db.insert(staffMembersTable)
      .values([
        {
          user_id: users[0].id,
          tenant_id: tenantId,
          position: 'Manager',
          permissions: ['view_reservations', 'edit_reservations'],
          is_active: true
        },
        {
          user_id: users[1].id,
          tenant_id: tenantId,
          position: 'Server',
          permissions: ['view_reservations'],
          is_active: true
        }
      ])
      .execute();

    const result = await getStaffMembers(tenantId);

    expect(result).toHaveLength(2);
    
    // Verify first staff member
    const manager = result.find(s => s.position === 'Manager');
    expect(manager).toBeDefined();
    expect(manager!.user_id).toBe(users[0].id);
    expect(manager!.tenant_id).toBe(tenantId);
    expect(manager!.position).toBe('Manager');
    expect(manager!.permissions).toEqual(['view_reservations', 'edit_reservations']);
    expect(manager!.is_active).toBe(true);
    expect(manager!.id).toBeDefined();
    expect(manager!.created_at).toBeInstanceOf(Date);
    expect(manager!.updated_at).toBeInstanceOf(Date);

    // Verify second staff member
    const server = result.find(s => s.position === 'Server');
    expect(server).toBeDefined();
    expect(server!.user_id).toBe(users[1].id);
    expect(server!.tenant_id).toBe(tenantId);
    expect(server!.position).toBe('Server');
    expect(server!.permissions).toEqual(['view_reservations']);
    expect(server!.is_active).toBe(true);
  });

  it('should return empty array when no staff members exist for tenant', async () => {
    // Create restaurant
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Empty Restaurant',
        email: 'empty@restaurant.com',
        phone: '+1234567890',
        address: '123 Empty St',
        city: 'Empty City',
        country: 'Empty Country',
        timezone: 'UTC',
        opening_hours: { monday: '09:00-22:00' },
        max_party_size: 8,
        advance_booking_days: 30,
        booking_window_hours: 2
      })
      .returning()
      .execute();

    const result = await getStaffMembers(restaurant[0].id);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should only return staff members for the specified tenant', async () => {
    // Create two restaurants
    const restaurants = await db.insert(restaurantsTable)
      .values([
        {
          name: 'Restaurant 1',
          email: 'restaurant1@test.com',
          phone: '+1111111111',
          address: '123 First St',
          city: 'First City',
          country: 'Test Country',
          timezone: 'UTC',
          opening_hours: { monday: '09:00-22:00' },
          max_party_size: 8,
          advance_booking_days: 30,
          booking_window_hours: 2
        },
        {
          name: 'Restaurant 2',
          email: 'restaurant2@test.com',
          phone: '+2222222222',
          address: '456 Second St',
          city: 'Second City',
          country: 'Test Country',
          timezone: 'UTC',
          opening_hours: { monday: '10:00-23:00' },
          max_party_size: 10,
          advance_booking_days: 60,
          booking_window_hours: 3
        }
      ])
      .returning()
      .execute();

    const tenant1Id = restaurants[0].id;
    const tenant2Id = restaurants[1].id;

    // Create users for both tenants
    const users = await db.insert(usersTable)
      .values([
        {
          firebase_uid: 'staff_tenant1_uid',
          email: 'staff1@tenant1.com',
          role: 'staff',
          tenant_id: tenant1Id,
          first_name: 'Alice',
          last_name: 'Johnson',
          preferred_language: 'en'
        },
        {
          firebase_uid: 'staff_tenant2_uid',
          email: 'staff1@tenant2.com',
          role: 'staff',
          tenant_id: tenant2Id,
          first_name: 'Bob',
          last_name: 'Wilson',
          preferred_language: 'en'
        }
      ])
      .returning()
      .execute();

    // Create staff members for both tenants
    await db.insert(staffMembersTable)
      .values([
        {
          user_id: users[0].id,
          tenant_id: tenant1Id,
          position: 'Chef',
          permissions: ['manage_kitchen'],
          is_active: true
        },
        {
          user_id: users[1].id,
          tenant_id: tenant2Id,
          position: 'Host',
          permissions: ['manage_seating'],
          is_active: true
        }
      ])
      .execute();

    // Test tenant isolation - should only get staff for tenant 1
    const tenant1Staff = await getStaffMembers(tenant1Id);
    expect(tenant1Staff).toHaveLength(1);
    expect(tenant1Staff[0].tenant_id).toBe(tenant1Id);
    expect(tenant1Staff[0].position).toBe('Chef');
    expect(tenant1Staff[0].user_id).toBe(users[0].id);

    // Test tenant isolation - should only get staff for tenant 2
    const tenant2Staff = await getStaffMembers(tenant2Id);
    expect(tenant2Staff).toHaveLength(1);
    expect(tenant2Staff[0].tenant_id).toBe(tenant2Id);
    expect(tenant2Staff[0].position).toBe('Host');
    expect(tenant2Staff[0].user_id).toBe(users[1].id);
  });

  it('should include both active and inactive staff members', async () => {
    // Create restaurant
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Mixed Staff Restaurant',
        email: 'mixed@restaurant.com',
        phone: '+1234567890',
        address: '123 Mixed St',
        city: 'Mixed City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { monday: '09:00-22:00' },
        max_party_size: 8,
        advance_booking_days: 30,
        booking_window_hours: 2
      })
      .returning()
      .execute();
    
    const tenantId = restaurant[0].id;

    // Create users
    const users = await db.insert(usersTable)
      .values([
        {
          firebase_uid: 'active_staff_uid',
          email: 'active@test.com',
          role: 'staff',
          tenant_id: tenantId,
          first_name: 'Active',
          last_name: 'Staff',
          preferred_language: 'en'
        },
        {
          firebase_uid: 'inactive_staff_uid',
          email: 'inactive@test.com',
          role: 'staff',
          tenant_id: tenantId,
          first_name: 'Inactive',
          last_name: 'Staff',
          preferred_language: 'en'
        }
      ])
      .returning()
      .execute();

    // Create staff members with different active status
    await db.insert(staffMembersTable)
      .values([
        {
          user_id: users[0].id,
          tenant_id: tenantId,
          position: 'Active Manager',
          permissions: ['all_permissions'],
          is_active: true
        },
        {
          user_id: users[1].id,
          tenant_id: tenantId,
          position: 'Former Employee',
          permissions: ['basic_permissions'],
          is_active: false
        }
      ])
      .execute();

    const result = await getStaffMembers(tenantId);

    expect(result).toHaveLength(2);
    
    const activeStaff = result.find(s => s.is_active === true);
    const inactiveStaff = result.find(s => s.is_active === false);

    expect(activeStaff).toBeDefined();
    expect(activeStaff!.position).toBe('Active Manager');
    
    expect(inactiveStaff).toBeDefined();
    expect(inactiveStaff!.position).toBe('Former Employee');
  });

  it('should handle non-existent tenant gracefully', async () => {
    const nonExistentTenantId = 99999;
    
    const result = await getStaffMembers(nonExistentTenantId);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });
});