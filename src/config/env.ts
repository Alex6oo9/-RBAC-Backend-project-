import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables (skip if already loaded in test mode)
if (!process.env.DATABASE_URL) {
  dotenv.config({ path: process.env.NODE_ENV === 'test' ? '.env.test' : '.env' });
}

const envSchema = z.object({
  DATABASE_URL: z.string().url().startsWith('postgresql://'),
  SESSION_SECRET: z.string().min(32, 'Session secret must be at least 32 characters'),
  SESSION_COOKIE_NAME: z.string().default('sid'),
  SESSION_COOKIE_SECURE: z
    .string()
    .transform((val) => val === 'true')
    .default('false'),
  SESSION_COOKIE_MAXAGE_MS: z
    .string()
    .transform((val) => parseInt(val, 10))
    .default('604800000'), // 7 days
  CORS_ORIGIN: z.string().url(),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z
    .string()
    .transform((val) => parseInt(val, 10))
    .default('5000'),
});

export type Env = z.infer<typeof envSchema>;

// Validate and export environment variables
export const env = envSchema.parse(process.env);
