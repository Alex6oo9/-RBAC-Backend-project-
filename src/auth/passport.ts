import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import bcrypt from 'bcrypt';
import * as usersRepo from '../db/repositories/users.repo.js';
import { logger } from '../utils/logger.js';
import type { User } from '../types/models.js';

/**
 * Passport Local Strategy Configuration
 * Authenticates users with email and password
 */
passport.use(
  new LocalStrategy(
    {
      usernameField: 'email',
      passwordField: 'password',
    },
    async (email, password, done) => {
      try {
        // Find user by email (includes password_hash)
        const user = await usersRepo.findUserByEmail(email);

        if (!user) {
          logger.info({ email }, 'Login attempt - user not found');
          return done(null, false, { message: 'Invalid credentials' });
        }

        // Check if user is active
        if (!user.is_active) {
          logger.info({ userId: user.id }, 'Login attempt - user inactive');
          return done(null, false, { message: 'Account is inactive' });
        }

        // Verify password
        const isValidPassword = await bcrypt.compare(password, user.password_hash);

        if (!isValidPassword) {
          logger.info({ userId: user.id }, 'Login attempt - invalid password');
          return done(null, false, { message: 'Invalid credentials' });
        }

        // Update last login timestamp
        await usersRepo.updateLastLogin(user.id);

        logger.info({ userId: user.id }, 'Login successful');

        // Remove password_hash before returning user
        const { password_hash, ...userWithoutPassword } = user;
        return done(null, userWithoutPassword as User);
      } catch (error) {
        logger.error({ error }, 'Error during authentication');
        return done(error);
      }
    }
  )
);

/**
 * Serialize user to session
 * Only store user ID in session
 */
passport.serializeUser((user, done) => {
  done(null, (user as User).id);
});

/**
 * Deserialize user from session
 * Fetch full user object from database (never returns password_hash)
 */
passport.deserializeUser(async (id: string, done) => {
  try {
    const user = await usersRepo.findUserById(id);

    if (!user) {
      return done(null, false);
    }

    done(null, user);
  } catch (error) {
    done(error);
  }
});

export default passport;
