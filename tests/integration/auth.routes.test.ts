import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createTestUser, createOwnerUser } from '../helpers/db.helper.js';
import type { Express } from 'express';

describe('Auth Routes', () => {
  let app: Express;

  beforeEach(() => {
    app = createApp();
  });

  describe('POST /auth/login', () => {
    it('should login with valid credentials', async () => {
      const { user, password } = await createTestUser({
        email: 'test@example.com',
      });

      const res = await request(app)
        .post('/auth/login')
        .send({
          email: user.email,
          password,
        })
        .expect(200);

      expect(res.body.user).toBeDefined();
      expect(res.body.user.id).toBe(user.id);
      expect(res.body.user.email).toBe(user.email);
      expect(res.body.user).not.toHaveProperty('password_hash');
      expect(res.body.permissions).toBeDefined();
      expect(Array.isArray(res.body.permissions)).toBe(true);
      expect(res.body.roles).toBeDefined();
      expect(Array.isArray(res.body.roles)).toBe(true);
      expect(res.headers['set-cookie']).toBeDefined();
    });

    it('should reject invalid password', async () => {
      const { user } = await createTestUser({
        email: 'test@example.com',
      });

      const res = await request(app)
        .post('/auth/login')
        .send({
          email: user.email,
          password: 'wrongpassword',
        })
        .expect(401);
    });

    it('should reject inactive user', async () => {
      const { user, password } = await createTestUser({
        email: 'test@example.com',
        is_active: false,
      });

      const res = await request(app)
        .post('/auth/login')
        .send({
          email: user.email,
          password,
        })
        .expect(401);
    });

    it('should reject non-existent user', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'nonexistent@example.com',
          password: 'password123',
        })
        .expect(401);
    });

    it('should validate email format', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'invalid-email',
          password: 'password123',
        })
        .expect(400);

      expect(res.body.error).toBe('Validation failed');
    });

    it('should validate password length', async () => {
      const res = await request(app)
        .post('/auth/login')
        .send({
          email: 'test@example.com',
          password: 'short',
        })
        .expect(400);

      expect(res.body.error).toBe('Validation failed');
    });

    it('should return all permissions for owner', async () => {
      const { user, password } = await createOwnerUser();

      const res = await request(app)
        .post('/auth/login')
        .send({
          email: user.email,
          password,
        })
        .expect(200);

      expect(res.body.permissions.length).toBeGreaterThan(15);
      expect(res.body.permissions).toContain('cars.read');
      expect(res.body.permissions).toContain('roles.manage');
    });
  });

  describe('POST /auth/logout', () => {
    it('should logout authenticated user', async () => {
      const { user, password } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .post('/auth/logout')
        .set('Cookie', cookie)
        .expect(200);
    });

    it('should return 401 for unauthenticated user', async () => {
      await request(app).post('/auth/logout').expect(401);
    });

    it('should invalidate session after logout', async () => {
      const { user, password } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      // Logout
      await request(app)
        .post('/auth/logout')
        .set('Cookie', cookie)
        .expect(200);

      // Try to access protected route with old cookie
      await request(app).get('/auth/me').set('Cookie', cookie).expect(401);
    });
  });

  describe('GET /auth/me', () => {
    it('should return current user with permissions and roles', async () => {
      const { user, password } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .get('/auth/me')
        .set('Cookie', cookie)
        .expect(200);

      expect(res.body.user).toBeDefined();
      expect(res.body.user.id).toBe(user.id);
      expect(res.body.user).not.toHaveProperty('password_hash');
      expect(res.body.permissions).toBeDefined();
      expect(res.body.roles).toBeDefined();
    });

    it('should return 401 for unauthenticated user', async () => {
      await request(app).get('/auth/me').expect(401);
    });

    it('should exclude denied permissions from list', async () => {
      const { user: owner, password: ownerPass } = await createOwnerUser();
      const { user, password } = await createTestUser();

      // Login as owner
      const ownerLogin = await request(app).post('/auth/login').send({
        email: owner.email,
        password: ownerPass,
      });

      const ownerCookie = ownerLogin.headers['set-cookie'][0];

      // Add grant and deny to user
      await request(app)
        .post(`/admin/users/${user.id}/permissions`)
        .set('Cookie', ownerCookie)
        .send({
          permissionKey: 'cars.read',
          effect: 'grant',
        });

      await request(app)
        .post(`/admin/users/${user.id}/permissions`)
        .set('Cookie', ownerCookie)
        .send({
          permissionKey: 'cars.create',
          effect: 'deny',
        });

      // Login as user
      const userLogin = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const userCookie = userLogin.headers['set-cookie'][0];

      const res = await request(app)
        .get('/auth/me')
        .set('Cookie', userCookie)
        .expect(200);

      expect(res.body.permissions).toContain('cars.read');
      expect(res.body.permissions).not.toContain('cars.create');
    });
  });
});
