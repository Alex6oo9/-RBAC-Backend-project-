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

describe('Admin Permissions Routes', () => {
  let app: Express;

  beforeEach(() => {
    app = createApp();
  });

  describe('GET /admin/permissions', () => {
    it('should allow owner to list permissions', async () => {
      const { user, password } = await createOwnerUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      const res = await request(app)
        .get('/admin/permissions')
        .set('Cookie', cookie)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0);
      expect(res.body[0]).toHaveProperty('key');
      expect(res.body[0]).toHaveProperty('description');
    });

    it('should allow user with roles.manage permission', async () => {
      const { user: owner } = await createOwnerUser();
      const { user, password } = await createTestUser();
      const role = await createTestRole('Manager', owner.id);

      await assignPermissionToRole(role.id, 'roles.manage', owner.id);
      await assignRoleToUser(user.id, role.id, owner.id);

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .get('/admin/permissions')
        .set('Cookie', cookie)
        .expect(200);
    });

    it('should deny user without permission', async () => {
      const { user, password } = await createTestUser();

      const loginRes = await request(app).post('/auth/login').send({
        email: user.email,
        password,
      });

      const cookie = loginRes.headers['set-cookie'][0];

      await request(app)
        .get('/admin/permissions')
        .set('Cookie', cookie)
        .expect(403);
    });

    it('should deny unauthenticated requests', async () => {
      await request(app).get('/admin/permissions').expect(401);
    });
  });
});
