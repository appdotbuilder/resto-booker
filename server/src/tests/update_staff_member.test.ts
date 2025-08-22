import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, restaurantsTable, staffMembersTable } from '../db/schema';
import { type UpdateStaffMemberInput } from '../schema';
import { updateStaffMember } from '../handlers/update_staff_member';
import { eq } from 'drizzle-orm';

describe('updateStaffMember', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update staff member position', async () => {
    // Create prerequisite data
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'test@restaurant.com',
        phone: '1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { monday: '9:00-17:00' }
      })
      .returning()
      .execute();

    const user = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid',
        email: 'staff@test.com',
        role: 'staff',
        tenant_id: restaurant[0].id,
        first_name: 'John',
        last_name: 'Doe'
      })
      .returning()
      .execute();

    const staffMember = await db.insert(staffMembersTable)
      .values({
        user_id: user[0].id,
        tenant_id: restaurant[0].id,
        position: 'Waiter',
        permissions: ['view_reservations']
      })
      .returning()
      .execute();

    // Update the staff member's position
    const updateInput: UpdateStaffMemberInput = {
      id: staffMember[0].id,
      position: 'Head Waiter'
    };

    const result = await updateStaffMember(updateInput);

    expect(result.id).toBe(staffMember[0].id);
    expect(result.position).toBe('Head Waiter');
    expect(result.user_id).toBe(user[0].id);
    expect(result.tenant_id).toBe(restaurant[0].id);
    expect(result.permissions).toEqual(['view_reservations']);
    expect(result.is_active).toBe(true);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update staff member permissions', async () => {
    // Create prerequisite data
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'test@restaurant.com',
        phone: '1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { monday: '9:00-17:00' }
      })
      .returning()
      .execute();

    const user = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid',
        email: 'staff@test.com',
        role: 'staff',
        tenant_id: restaurant[0].id,
        first_name: 'Jane',
        last_name: 'Smith'
      })
      .returning()
      .execute();

    const staffMember = await db.insert(staffMembersTable)
      .values({
        user_id: user[0].id,
        tenant_id: restaurant[0].id,
        position: 'Manager',
        permissions: ['view_reservations']
      })
      .returning()
      .execute();

    // Update the staff member's permissions
    const updateInput: UpdateStaffMemberInput = {
      id: staffMember[0].id,
      permissions: ['view_reservations', 'manage_reservations', 'manage_staff']
    };

    const result = await updateStaffMember(updateInput);

    expect(result.id).toBe(staffMember[0].id);
    expect(result.position).toBe('Manager');
    expect(result.permissions).toEqual(['view_reservations', 'manage_reservations', 'manage_staff']);
    expect(result.is_active).toBe(true);
  });

  it('should update staff member active status', async () => {
    // Create prerequisite data
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'test@restaurant.com',
        phone: '1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { monday: '9:00-17:00' }
      })
      .returning()
      .execute();

    const user = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid',
        email: 'staff@test.com',
        role: 'staff',
        tenant_id: restaurant[0].id,
        first_name: 'Bob',
        last_name: 'Johnson'
      })
      .returning()
      .execute();

    const staffMember = await db.insert(staffMembersTable)
      .values({
        user_id: user[0].id,
        tenant_id: restaurant[0].id,
        position: 'Waiter',
        permissions: ['view_reservations'],
        is_active: true
      })
      .returning()
      .execute();

    // Deactivate the staff member
    const updateInput: UpdateStaffMemberInput = {
      id: staffMember[0].id,
      is_active: false
    };

    const result = await updateStaffMember(updateInput);

    expect(result.id).toBe(staffMember[0].id);
    expect(result.is_active).toBe(false);
    expect(result.position).toBe('Waiter');
    expect(result.permissions).toEqual(['view_reservations']);
  });

  it('should update multiple fields at once', async () => {
    // Create prerequisite data
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'test@restaurant.com',
        phone: '1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { monday: '9:00-17:00' }
      })
      .returning()
      .execute();

    const user = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid',
        email: 'staff@test.com',
        role: 'staff',
        tenant_id: restaurant[0].id,
        first_name: 'Alice',
        last_name: 'Brown'
      })
      .returning()
      .execute();

    const staffMember = await db.insert(staffMembersTable)
      .values({
        user_id: user[0].id,
        tenant_id: restaurant[0].id,
        position: 'Host',
        permissions: ['view_reservations'],
        is_active: true
      })
      .returning()
      .execute();

    // Update multiple fields
    const updateInput: UpdateStaffMemberInput = {
      id: staffMember[0].id,
      position: 'Senior Host',
      permissions: ['view_reservations', 'create_reservations'],
      is_active: false
    };

    const result = await updateStaffMember(updateInput);

    expect(result.id).toBe(staffMember[0].id);
    expect(result.position).toBe('Senior Host');
    expect(result.permissions).toEqual(['view_reservations', 'create_reservations']);
    expect(result.is_active).toBe(false);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save changes to database', async () => {
    // Create prerequisite data
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'test@restaurant.com',
        phone: '1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { monday: '9:00-17:00' }
      })
      .returning()
      .execute();

    const user = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid',
        email: 'staff@test.com',
        role: 'staff',
        tenant_id: restaurant[0].id,
        first_name: 'Charlie',
        last_name: 'Wilson'
      })
      .returning()
      .execute();

    const staffMember = await db.insert(staffMembersTable)
      .values({
        user_id: user[0].id,
        tenant_id: restaurant[0].id,
        position: 'Bartender',
        permissions: ['view_reservations']
      })
      .returning()
      .execute();

    // Update the staff member
    const updateInput: UpdateStaffMemberInput = {
      id: staffMember[0].id,
      position: 'Head Bartender'
    };

    await updateStaffMember(updateInput);

    // Verify changes are saved in database
    const updatedStaffMembers = await db.select()
      .from(staffMembersTable)
      .where(eq(staffMembersTable.id, staffMember[0].id))
      .execute();

    expect(updatedStaffMembers).toHaveLength(1);
    expect(updatedStaffMembers[0].position).toBe('Head Bartender');
    expect(updatedStaffMembers[0].updated_at).toBeInstanceOf(Date);
    expect(updatedStaffMembers[0].updated_at.getTime()).toBeGreaterThan(staffMember[0].updated_at.getTime());
  });

  it('should throw error for non-existent staff member', async () => {
    const updateInput: UpdateStaffMemberInput = {
      id: 999999,
      position: 'Manager'
    };

    await expect(updateStaffMember(updateInput)).rejects.toThrow(/Staff member with id 999999 not found/i);
  });

  it('should handle empty permissions array', async () => {
    // Create prerequisite data
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'test@restaurant.com',
        phone: '1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { monday: '9:00-17:00' }
      })
      .returning()
      .execute();

    const user = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid',
        email: 'staff@test.com',
        role: 'staff',
        tenant_id: restaurant[0].id,
        first_name: 'David',
        last_name: 'Lee'
      })
      .returning()
      .execute();

    const staffMember = await db.insert(staffMembersTable)
      .values({
        user_id: user[0].id,
        tenant_id: restaurant[0].id,
        position: 'Cleaner',
        permissions: ['view_schedule']
      })
      .returning()
      .execute();

    // Update to empty permissions
    const updateInput: UpdateStaffMemberInput = {
      id: staffMember[0].id,
      permissions: []
    };

    const result = await updateStaffMember(updateInput);

    expect(result.permissions).toEqual([]);
    expect(result.position).toBe('Cleaner');
  });

  it('should handle updating only one field while preserving others', async () => {
    // Create prerequisite data
    const restaurant = await db.insert(restaurantsTable)
      .values({
        name: 'Test Restaurant',
        email: 'test@restaurant.com',
        phone: '1234567890',
        address: '123 Main St',
        city: 'Test City',
        country: 'Test Country',
        timezone: 'UTC',
        opening_hours: { monday: '9:00-17:00' }
      })
      .returning()
      .execute();

    const user = await db.insert(usersTable)
      .values({
        firebase_uid: 'test-uid',
        email: 'staff@test.com',
        role: 'staff',
        tenant_id: restaurant[0].id,
        first_name: 'Eva',
        last_name: 'Garcia'
      })
      .returning()
      .execute();

    const staffMember = await db.insert(staffMembersTable)
      .values({
        user_id: user[0].id,
        tenant_id: restaurant[0].id,
        position: 'Chef',
        permissions: ['manage_kitchen', 'view_orders'],
        is_active: true
      })
      .returning()
      .execute();

    // Update only is_active field
    const updateInput: UpdateStaffMemberInput = {
      id: staffMember[0].id,
      is_active: false
    };

    const result = await updateStaffMember(updateInput);

    expect(result.is_active).toBe(false);
    expect(result.position).toBe('Chef'); // Preserved
    expect(result.permissions).toEqual(['manage_kitchen', 'view_orders']); // Preserved
    expect(result.user_id).toBe(user[0].id); // Preserved
    expect(result.tenant_id).toBe(restaurant[0].id); // Preserved
  });
});