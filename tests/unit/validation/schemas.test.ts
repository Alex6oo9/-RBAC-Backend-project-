import { describe, it, expect } from 'vitest';
import {
  loginSchema,
  createUserSchema,
  updateUserSchema,
  createRoleSchema,
  setRolePermissionsSchema,
  userPermissionOverrideSchema,
  assignRoleSchema,
} from '../../../src/validation/schemas.js';
import { ZodError } from 'zod';

describe('Validation Schemas', () => {
  describe('loginSchema', () => {
    it('should validate correct login data', () => {
      const data = {
        email: 'user@example.com',
        password: 'password123',
      };

      const result = loginSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should reject invalid email', () => {
      const data = {
        email: 'invalid-email',
        password: 'password123',
      };

      expect(() => loginSchema.parse(data)).toThrow(ZodError);
    });

    it('should reject short password', () => {
      const data = {
        email: 'user@example.com',
        password: 'short',
      };

      expect(() => loginSchema.parse(data)).toThrow(ZodError);
    });

    it('should reject unknown fields (strict mode)', () => {
      const data = {
        email: 'user@example.com',
        password: 'password123',
        extra: 'field',
      };

      expect(() => loginSchema.parse(data)).toThrow(ZodError);
    });
  });

  describe('createUserSchema', () => {
    it('should validate correct user data', () => {
      const data = {
        email: 'user@example.com',
        password: 'password123',
        full_name: 'John Doe',
        roleIds: [1, 2],
      };

      const result = createUserSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should default roleIds to empty array', () => {
      const data = {
        email: 'user@example.com',
        password: 'password123',
        full_name: 'John Doe',
      };

      const result = createUserSchema.parse(data);
      expect(result.roleIds).toEqual([]);
    });

    it('should reject invalid email', () => {
      const data = {
        email: 'invalid',
        password: 'password123',
        full_name: 'John Doe',
      };

      expect(() => createUserSchema.parse(data)).toThrow(ZodError);
    });

    it('should reject empty full_name', () => {
      const data = {
        email: 'user@example.com',
        password: 'password123',
        full_name: '',
      };

      expect(() => createUserSchema.parse(data)).toThrow(ZodError);
    });

    it('should reject unknown fields', () => {
      const data = {
        email: 'user@example.com',
        password: 'password123',
        full_name: 'John Doe',
        extraField: 'value',
      };

      expect(() => createUserSchema.parse(data)).toThrow(ZodError);
    });
  });

  describe('updateUserSchema', () => {
    it('should validate full_name update', () => {
      const data = { full_name: 'New Name' };
      const result = updateUserSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should validate is_active update', () => {
      const data = { is_active: false };
      const result = updateUserSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should validate both fields', () => {
      const data = { full_name: 'New Name', is_active: true };
      const result = updateUserSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should reject empty object', () => {
      expect(() => updateUserSchema.parse({})).toThrow(ZodError);
    });

    it('should reject unknown fields', () => {
      const data = { full_name: 'New Name', password: 'newpass' };
      expect(() => updateUserSchema.parse(data)).toThrow(ZodError);
    });
  });

  describe('createRoleSchema', () => {
    it('should validate correct role data', () => {
      const data = {
        name: 'Manager',
        description: 'Manager role',
      };

      const result = createRoleSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should allow null description', () => {
      const data = {
        name: 'Manager',
        description: null,
      };

      const result = createRoleSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should allow missing description', () => {
      const data = { name: 'Manager' };
      const result = createRoleSchema.parse(data);
      expect(result.name).toBe('Manager');
    });

    it('should reject empty name', () => {
      const data = { name: '' };
      expect(() => createRoleSchema.parse(data)).toThrow(ZodError);
    });
  });

  describe('setRolePermissionsSchema', () => {
    it('should validate permission keys array', () => {
      const data = {
        permissionKeys: ['cars.read', 'cars.create'],
      };

      const result = setRolePermissionsSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should allow empty array', () => {
      const data = { permissionKeys: [] };
      const result = setRolePermissionsSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should reject non-array', () => {
      const data = { permissionKeys: 'cars.read' };
      expect(() => setRolePermissionsSchema.parse(data)).toThrow(ZodError);
    });
  });

  describe('userPermissionOverrideSchema', () => {
    it('should validate grant override', () => {
      const data = {
        permissionKey: 'cars.read',
        effect: 'grant' as const,
      };

      const result = userPermissionOverrideSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should validate deny override', () => {
      const data = {
        permissionKey: 'cars.read',
        effect: 'deny' as const,
      };

      const result = userPermissionOverrideSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should reject invalid effect', () => {
      const data = {
        permissionKey: 'cars.read',
        effect: 'invalid',
      };

      expect(() => userPermissionOverrideSchema.parse(data)).toThrow(ZodError);
    });

    it('should reject empty permission key', () => {
      const data = {
        permissionKey: '',
        effect: 'grant' as const,
      };

      expect(() => userPermissionOverrideSchema.parse(data)).toThrow(ZodError);
    });
  });

  describe('assignRoleSchema', () => {
    it('should validate role ID', () => {
      const data = { roleId: 5 };
      const result = assignRoleSchema.parse(data);
      expect(result).toEqual(data);
    });

    it('should reject negative role ID', () => {
      const data = { roleId: -1 };
      expect(() => assignRoleSchema.parse(data)).toThrow(ZodError);
    });

    it('should reject zero role ID', () => {
      const data = { roleId: 0 };
      expect(() => assignRoleSchema.parse(data)).toThrow(ZodError);
    });
  });
});
