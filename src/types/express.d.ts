// Express type augmentation for session and user

import { User } from './models.js';

declare global {
  namespace Express {
    interface User extends Omit<import('./models.js').User, 'password_hash'> {}
  }
}

declare module 'express-session' {
  interface SessionData {
    passport?: {
      user?: string; // Store only user ID (UUID) in session
    };
  }
}

export {};
