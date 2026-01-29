import session from 'express-session';
import connectPgSimple from 'connect-pg-simple';
import { pool } from '../db/pool.js';
import { env } from '../config/env.js';

const PgSession = connectPgSimple(session);

// Increase max listeners to avoid warnings in tests
const isTest = process.env.NODE_ENV === 'test';
if (isTest) {
  pool.setMaxListeners(50);
}

// Create session store as a singleton to avoid max listener warnings
const pgStore = new PgSession({
  pool: pool,
  tableName: 'session',
  createTableIfMissing: false, // Schema should already exist
});

// Increase max listeners on the store itself
if (isTest) {
  pgStore.setMaxListeners(50);
}

/**
 * Session configuration with PostgreSQL store
 */
export const sessionConfig: session.SessionOptions = {
  store: pgStore,
  secret: env.SESSION_SECRET,
  name: env.SESSION_COOKIE_NAME,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.SESSION_COOKIE_SECURE,
    maxAge: env.SESSION_COOKIE_MAXAGE_MS,
  },
};
