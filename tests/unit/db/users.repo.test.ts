import { describe, it, expect, beforeEach } from 'vitest';
import * as usersRepo from '../../../src/db/repositories/users.repo.js';
import { createTestUser, createOwnerUser } from '../../helpers/db.helper.js';
import bcrypt from 'bcrypt';

describe('Users Repository', () => {
  describe('findUserByEmail', () => {
    it('should return user when email exists', async () => {
      const { user } = await createTestUser({ email: 'test@example.com' });

      const found = await usersRepo.findUserByEmail('test@example.com');

      expect(found).toBeDefined();
      expect(found?.id).toBe(user.id);
      expect(found?.email).toBe('test@example.com');
    });

    it('should return null when email does not exist', async () => {
      const found = await usersRepo.findUserByEmail('nonexistent@example.com');
      expect(found).toBeNull();
    });

    it('should return password_hash for authentication', async () => {
      const { user } = await createTestUser({ email: 'test@example.com' });

      const found = await usersRepo.findUserByEmail('test@example.com');

      expect(found).toBeDefined();
      expect(found).toHaveProperty('password_hash');
      expect(typeof found?.password_hash).toBe('string');
    });
  });

  describe('findUserById', () => {
    it('should return user when ID exists', async () => {
      const { user } = await createTestUser();

      const found = await usersRepo.findUserById(user.id);

      expect(found).toBeDefined();
      expect(found?.id).toBe(user.id);
      expect(found?.email).toBe(user.email);
    });

    it('should return null when ID does not exist', async () => {
      const nonExistentUserId = '00000000-0000-0000-0000-000000000000';
      const found = await usersRepo.findUserById(nonExistentUserId);
      expect(found).toBeNull();
    });

    it('should NEVER return password_hash', async () => {
      const { user } = await createTestUser();

      const found = await usersRepo.findUserById(user.id);

      expect(found).toBeDefined();
      expect(found).not.toHaveProperty('password_hash');
    });
  });

  describe('createUser', () => {
    it('should create user with hashed password', async () => {
      const userData = {
        email: 'newuser@example.com',
        password: 'password123',
        full_name: 'New User',
      };

      const user = await usersRepo.createUser(userData);

      expect(user.id).toBeDefined();
      expect(user.email).toBe(userData.email);
      expect(user.full_name).toBe(userData.full_name);
      expect(user.is_active).toBe(true);
      expect(user.is_owner).toBe(false);
      expect(user).not.toHaveProperty('password_hash');

      // Verify password was hashed
      const foundWithHash = await usersRepo.findUserByEmail(userData.email);
      expect(foundWithHash?.password_hash).toBeDefined();
      expect(foundWithHash?.password_hash).not.toBe(userData.password);

      // Verify hash is valid
      const isValid = await bcrypt.compare(userData.password, foundWithHash!.password_hash);
      expect(isValid).toBe(true);
    });

    it('should reject duplicate email', async () => {
      await createTestUser({ email: 'duplicate@example.com' });

      await expect(
        usersRepo.createUser({
          email: 'duplicate@example.com',
          password: 'password123',
          full_name: 'Duplicate User',
        })
      ).rejects.toThrow();
    });

    it('should create user with custom is_active and is_owner', async () => {
      const user = await usersRepo.createUser({
        email: 'owner@example.com',
        password: 'password123',
        full_name: 'Owner User',
        is_active: false,
        is_owner: true,
      });

      expect(user.is_active).toBe(false);
      expect(user.is_owner).toBe(true);
    });
  });

  describe('setUserActive', () => {
    it('should set user to active', async () => {
      const { user } = await createTestUser({ is_active: false });

      await usersRepo.setUserActive(user.id, true);

      const updated = await usersRepo.findUserById(user.id);
      expect(updated?.is_active).toBe(true);
    });

    it('should set user to inactive', async () => {
      const { user } = await createTestUser({ is_active: true });

      await usersRepo.setUserActive(user.id, false);

      const updated = await usersRepo.findUserById(user.id);
      expect(updated?.is_active).toBe(false);
    });
  });

  describe('updateLastLogin', () => {
    it('should update last_login_at timestamp', async () => {
      const { user } = await createTestUser();
      expect(user.last_login_at).toBeNull();

      await usersRepo.updateLastLogin(user.id);

      const updated = await usersRepo.findUserById(user.id);
      expect(updated?.last_login_at).toBeDefined();
      expect(updated?.last_login_at).toBeInstanceOf(Date);
    });
  });

  describe('listUsers', () => {
    it('should return all users', async () => {
      await createTestUser({ email: 'user1@example.com' });
      await createTestUser({ email: 'user2@example.com' });

      const users = await usersRepo.listUsers();

      expect(users.length).toBeGreaterThanOrEqual(2);
      expect(users[0]).toHaveProperty('email');
      expect(users[0]).toHaveProperty('roles');
      expect(users[0]).not.toHaveProperty('password_hash');
    });

    it('should include roles array for each user', async () => {
      const { user } = await createOwnerUser();

      const users = await usersRepo.listUsers();
      const foundUser = users.find((u) => u.id === user.id);

      expect(foundUser).toBeDefined();
      expect(Array.isArray(foundUser?.roles)).toBe(true);
    });

    it('should return empty roles array for user with no roles', async () => {
      const { user } = await createTestUser();

      const users = await usersRepo.listUsers();
      const foundUser = users.find((u) => u.id === user.id);

      expect(foundUser?.roles).toEqual([]);
    });
  });

  describe('updateUser', () => {
    it('should update user full_name', async () => {
      const { user } = await createTestUser();

      await usersRepo.updateUser(user.id, { full_name: 'Updated Name' });

      const updated = await usersRepo.findUserById(user.id);
      expect(updated?.full_name).toBe('Updated Name');
    });

    it('should not update password through updateUser', async () => {
      const { user, password } = await createTestUser();

      await usersRepo.updateUser(user.id, { full_name: 'Updated Name' });

      const updatedWithHash = await usersRepo.findUserByEmail(user.email);
      const isValid = await bcrypt.compare(password, updatedWithHash!.password_hash);
      expect(isValid).toBe(true);
    });
  });
});
