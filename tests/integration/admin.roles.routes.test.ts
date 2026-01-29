import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import {
  createTestUser,
  createOwnerUser,
  createTestRole,
  assignRoleToUser,
  assignPermissionToRole,
} from '../helpers/db.helper.js';
import type { Express } from 'express';

describe('Admin Roles Routes', () => {
  let app: Express;

  beforeEach(() => {
    app = createApp();
  });

  describe('POST /admin/roles', () => {
    it('should create role with valid data', async () => {
      const { user, password } = await createOwnerUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .post('/admin/roles')
        .set('Cookie', cookie)
        .send({
          name: 'Test Role',
          description: 'Test description',
        })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.name).toBe('Test Role');
      expect(res.body.description).toBe('Test description');
      expect(res.body.is_active).toBe(true);
    });

    it('should create role with null description', async () => {
      const { user, password } = await createOwnerUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .post('/admin/roles')
        .set('Cookie', cookie)
        .send({
          name: 'Test Role',
          description: null,
        })
        .expect(201);

      expect(res.body.description).toBeNull();
    });

    it('should reject duplicate role name', async () => {
      const { user, password } = await createOwnerUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post('/admin/roles')
        .set('Cookie', cookie)
        .send({
          name: 'Duplicate Role',
          description: null,
        })
        .expect(201);

      await request(app)
        .post('/admin/roles')
        .set('Cookie', cookie)
        .send({
          name: 'Duplicate Role',
          description: null,
        })
        .expect(500);
    });

    it('should validate empty name', async () => {
      const { user, password } = await createOwnerUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .post('/admin/roles')
        .set('Cookie', cookie)
        .send({
          name: '',
          description: null,
        })
        .expect(400);

      expect(res.body.error).toBe('Validation failed');
    });

    it('should require roles.manage permission', async () => {
      const { user, password } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post('/admin/roles')
        .set('Cookie', cookie)
        .send({
          name: 'Test Role',
        })
        .expect(403);
    });
  });

  describe('GET /admin/roles', () => {
    it('should list roles with permission counts', async () => {
      const { user, password } = await createOwnerUser();
      await createTestRole('Test Role 1', user.id);
      await createTestRole('Test Role 2', user.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .get('/admin/roles')
        .set('Cookie', cookie)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(2);
      expect(res.body[0]).toHaveProperty('permission_count');
    });

    it('should require roles.manage permission', async () => {
      const { user, password } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app).get('/admin/roles').set('Cookie', cookie).expect(403);
    });
  });

  describe('GET /admin/roles/:roleId/permissions', () => {
    it('should return permission keys for role', async () => {
      const { user, password } = await createOwnerUser();
      const role = await createTestRole('Test Role', user.id);

      await assignPermissionToRole(role.id, 'cars.read', user.id);
      await assignPermissionToRole(role.id, 'cars.create', user.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .get(`/admin/roles/${role.id}/permissions`)
        .set('Cookie', cookie)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toContain('cars.read');
      expect(res.body).toContain('cars.create');
    });

    it('should require roles.manage permission', async () => {
      const { user: owner } = await createOwnerUser();
      const { user, password } = await createTestUser();
      const role = await createTestRole('Test Role', owner.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .get(`/admin/roles/${role.id}/permissions`)
        .set('Cookie', cookie)
        .expect(403);
    });
  });

  describe('POST /admin/roles/:roleId/permissions', () => {
    it('should set permissions for role', async () => {
      const { user, password } = await createOwnerUser();
      const role = await createTestRole('Test Role', user.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post(`/admin/roles/${role.id}/permissions`)
        .set('Cookie', cookie)
        .send({
          permissionKeys: ['cars.read', 'cars.create', 'rentals.read'],
        })
        .expect(200);

      // Verify permissions were set
      const res = await request(app)
        .get(`/admin/roles/${role.id}/permissions`)
        .set('Cookie', cookie)
        .expect(200);

      expect(res.body.length).toBe(3);
      expect(res.body).toContain('cars.read');
    });

    it('should replace existing permissions', async () => {
      const { user, password } = await createOwnerUser();
      const role = await createTestRole('Test Role', user.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      // Set initial permissions
      await request(app)
        .post(`/admin/roles/${role.id}/permissions`)
        .set('Cookie', cookie)
        .send({
          permissionKeys: ['cars.read', 'cars.create'],
        });

      // Replace with new permissions
      await request(app)
        .post(`/admin/roles/${role.id}/permissions`)
        .set('Cookie', cookie)
        .send({
          permissionKeys: ['rentals.read'],
        })
        .expect(200);

      // Verify only new permissions exist
      const res = await request(app)
        .get(`/admin/roles/${role.id}/permissions`)
        .set('Cookie', cookie);

      expect(res.body).toEqual(['rentals.read']);
    });

    it('should reject invalid permission keys', async () => {
      const { user, password } = await createOwnerUser();
      const role = await createTestRole('Test Role', user.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post(`/admin/roles/${role.id}/permissions`)
        .set('Cookie', cookie)
        .send({
          permissionKeys: ['cars.read', 'invalid.permission'],
        })
        .expect(500);
    });

    it('should require permissions.assign OR roles.manage', async () => {
      const { user: owner } = await createOwnerUser();
      const { user, password } = await createTestUser();
      const role = await createTestRole('Test Role', owner.id);
      const userRole = await createTestRole('User Role', owner.id);

      // Grant only permissions.assign
      await assignPermissionToRole(userRole.id, 'permissions.assign', owner.id);
      await assignRoleToUser(user.id, userRole.id, owner.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post(`/admin/roles/${role.id}/permissions`)
        .set('Cookie', cookie)
        .send({
          permissionKeys: ['cars.read'],
        })
        .expect(200);
    });
  });
});
