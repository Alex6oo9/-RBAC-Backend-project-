import request from 'supertest';
import type { Express } from 'express';

/**
 * Login as a user and return session cookie
 */
export async function loginAs(
  app: Express,
  credentials: { email: string; password: string }
): Promise<string> {
  const res = await request(app).post('/auth/login').send(credentials).expect(200);

  const cookies = res.headers['set-cookie'];
  if (!cookies || !cookies.length) {
    throw new Error('No session cookie returned from login');
  }

  return cookies[0];
}

/**
 * Extract session cookie value from Set-Cookie header
 */
export function extractSessionCookie(setCookieHeader: string[]): string {
  if (!setCookieHeader || !setCookieHeader.length) {
    throw new Error('No Set-Cookie header found');
  }
  return setCookieHeader[0];
}
