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

describe('Admin Users Routes', () => {
  let app: Express;

  beforeEach(() => {
    app = createApp();
  });

  describe('POST /admin/users', () => {
    it('should create user with roles', async () => {
      const { user: owner, password: ownerPass } = await createOwnerUser();
      const role = await createTestRole('Manager', owner.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: owner.email,
        password: ownerPass,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .post('/admin/users')
        .set('Cookie', cookie)
        .send({
          email: 'newuser@example.com',
          password: 'password123',
          full_name: 'New User',
          roleIds: [role.id],
        })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.email).toBe('newuser@example.com');
      expect(res.body.full_name).toBe('New User');
      expect(res.body).not.toHaveProperty('password_hash');
      expect(res.body.roles).toContain('Manager');
    });

    it('should create user without roles', async () => {
      const { user, password } = await createOwnerUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .post('/admin/users')
        .set('Cookie', cookie)
        .send({
          email: 'newuser@example.com',
          password: 'password123',
          full_name: 'New User',
        })
        .expect(201);

      expect(res.body.roles).toEqual([]);
    });

    it('should never return password_hash', async () => {
      const { user, password } = await createOwnerUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .post('/admin/users')
        .set('Cookie', cookie)
        .send({
          email: 'newuser@example.com',
          password: 'password123',
          full_name: 'New User',
        })
        .expect(201);

      expect(res.body).not.toHaveProperty('password_hash');
    });

    it('should reject duplicate email', async () => {
      const { user, password } = await createOwnerUser();
      await createTestUser({ email: 'duplicate@example.com' });

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post('/admin/users')
        .set('Cookie', cookie)
        .send({
          email: 'duplicate@example.com',
          password: 'password123',
          full_name: 'Duplicate User',
        })
        .expect(500);
    });

    it('should require employees.create permission', async () => {
      const { user, password } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post('/admin/users')
        .set('Cookie', cookie)
        .send({
          email: 'newuser@example.com',
          password: 'password123',
          full_name: 'New User',
        })
        .expect(403);
    });

    it('should validate email format', async () => {
      const { user, password } = await createOwnerUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .post('/admin/users')
        .set('Cookie', cookie)
        .send({
          email: 'invalid-email',
          password: 'password123',
          full_name: 'New User',
        })
        .expect(400);

      expect(res.body.error).toBe('Validation failed');
    });
  });

  describe('GET /admin/users', () => {
    it('should list users with active roles', async () => {
      const { user, password } = await createOwnerUser();
      await createTestUser({ email: 'user1@example.com' });
      await createTestUser({ email: 'user2@example.com' });

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .get('/admin/users')
        .set('Cookie', cookie)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(3);
      expect(res.body[0]).toHaveProperty('email');
      expect(res.body[0]).toHaveProperty('roles');
      expect(res.body[0]).not.toHaveProperty('password_hash');
    });

    it('should require employees.read permission', async () => {
      const { user, password } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app).get('/admin/users').set('Cookie', cookie).expect(403);
    });
  });

  describe('PATCH /admin/users/:userId', () => {
    it('should update user full_name', async () => {
      const { user: owner, password: ownerPass } = await createOwnerUser();
      const { user } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: owner.email,
        password: ownerPass,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .patch(`/admin/users/${user.id}`)
        .set('Cookie', cookie)
        .send({
          full_name: 'Updated Name',
        })
        .expect(200);

      expect(res.body.full_name).toBe('Updated Name');
    });

    it('should update user is_active', async () => {
      const { user: owner, password: ownerPass } = await createOwnerUser();
      const { user } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: owner.email,
        password: ownerPass,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .patch(`/admin/users/${user.id}`)
        .set('Cookie', cookie)
        .send({
          is_active: false,
        })
        .expect(200);

      expect(res.body.is_active).toBe(false);
    });

    it('should require employees.update permission', async () => {
      const { user: targetUser } = await createTestUser({ email: 'target@example.com' });
      const { user, password } = await createTestUser({ email: 'user@example.com' });

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .patch(`/admin/users/${targetUser.id}`)
        .set('Cookie', cookie)
        .send({
          full_name: 'Updated Name',
        })
        .expect(403);
    });
  });

  describe('POST /admin/users/:userId/roles', () => {
    it('should assign role to user', async () => {
      const { user: owner, password: ownerPass } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Manager', owner.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: owner.email,
        password: ownerPass,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post(`/admin/users/${user.id}/roles`)
        .set('Cookie', cookie)
        .send({
          roleId: role.id,
        })
        .expect(200);
    });

    it('should require roles.manage permission', async () => {
      const { user: owner } = await createOwnerUser();
      const { user: targetUser } = await createTestUser({ email: 'target@example.com' });
      const { user, password } = await createTestUser({ email: 'user@example.com' });
      const role = await createTestRole('Manager', owner.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post(`/admin/users/${targetUser.id}/roles`)
        .set('Cookie', cookie)
        .send({
          roleId: role.id,
        })
        .expect(403);
    });
  });

  describe('DELETE /admin/users/:userId/roles/:roleId', () => {
    it('should revoke role from user', async () => {
      const { user: owner, password: ownerPass } = await createOwnerUser();
      const { user } = await createTestUser();
      const role = await createTestRole('Manager', owner.id);

      await assignRoleToUser(user.id, role.id, owner.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: owner.email,
        password: ownerPass,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .delete(`/admin/users/${user.id}/roles/${role.id}`)
        .set('Cookie', cookie)
        .expect(200);
    });

    it('should require roles.manage permission', async () => {
      const { user: owner } = await createOwnerUser();
      const { user: targetUser } = await createTestUser({ email: 'target@example.com' });
      const { user, password } = await createTestUser({ email: 'user@example.com' });
      const role = await createTestRole('Manager', owner.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .delete(`/admin/users/${targetUser.id}/roles/${role.id}`)
        .set('Cookie', cookie)
        .expect(403);
    });
  });

  describe('POST /admin/users/:userId/permissions', () => {
    it('should add grant override', async () => {
      const { user: owner, password: ownerPass } = await createOwnerUser();
      const { user, password } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: owner.email,
        password: ownerPass,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post(`/admin/users/${user.id}/permissions`)
        .set('Cookie', cookie)
        .send({
          permissionKey: 'cars.read',
          effect: 'grant',
        })
        .expect(200);

      // Verify user can now access
      const userLogin = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const userCookie = userLogin.headers['set-cookie'][0];

      const meRes = await request(app).get('/auth/me').set('Cookie', userCookie);

      expect(meRes.body.permissions).toContain('cars.read');
    });

    it('should add deny override', async () => {
      const { user: owner, password: ownerPass } = await createOwnerUser();
      const { user, password } = await createTestUser();
      const role = await createTestRole('Manager', owner.id);

      await assignPermissionToRole(role.id, 'cars.read', owner.id);
      await assignRoleToUser(user.id, role.id, owner.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: owner.email,
        password: ownerPass,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      // Add deny override
      await request(app)
        .post(`/admin/users/${user.id}/permissions`)
        .set('Cookie', cookie)
        .send({
          permissionKey: 'cars.read',
          effect: 'deny',
        })
        .expect(200);

      // Verify deny wins over role grant
      const userLogin = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const userCookie = userLogin.headers['set-cookie'][0];

      const meRes = await request(app).get('/auth/me').set('Cookie', userCookie);

      expect(meRes.body.permissions).not.toContain('cars.read');
    });

    it('should require permissions.assign OR roles.manage', async () => {
      const { user: owner } = await createOwnerUser();
      const { user: targetUser } = await createTestUser({ email: 'target@example.com' });
      const { user, password } = await createTestUser({ email: 'user@example.com' });

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post(`/admin/users/${targetUser.id}/permissions`)
        .set('Cookie', cookie)
        .send({
          permissionKey: 'cars.read',
          effect: 'grant',
        })
        .expect(403);
    });
  });

  describe('DELETE /admin/users/:userId/permissions/:permissionKey', () => {
    it('should revoke permission override', async () => {
      const { user: owner, password: ownerPass } = await createOwnerUser();
      const { user } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: owner.email,
        password: ownerPass,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      // Add override
      await request(app)
        .post(`/admin/users/${user.id}/permissions`)
        .set('Cookie', cookie)
        .send({
          permissionKey: 'cars.read',
          effect: 'grant',
        });

      // Revoke override
      await request(app)
        .delete(`/admin/users/${user.id}/permissions/cars.read`)
        .set('Cookie', cookie)
        .expect(200);
    });

    it('should require permissions.assign OR roles.manage', async () => {
      const { user: owner } = await createOwnerUser();
      const { user: targetUser } = await createTestUser({ email: 'target@example.com' });
      const { user, password } = await createTestUser({ email: 'user@example.com' });

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .delete(`/admin/users/${targetUser.id}/permissions/cars.read`)
        .set('Cookie', cookie)
        .expect(403);
    });
  });
});
