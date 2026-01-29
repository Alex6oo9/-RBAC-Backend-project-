import cors from 'cors';
import { env } from '../config/env.js';

/**
 * CORS configuration
 * Only allow requests from configured origin
 */
export const corsConfig = cors({
  origin: env.CORS_ORIGIN,
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});
