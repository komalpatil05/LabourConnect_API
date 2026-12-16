import type { NextFunction, Request, Response } from 'express';
import { createUserClient } from '../config/supabase.js';
import { getOrEnsureProfile } from '../services/auth.service.js';
import { ApiError, asyncHandler } from './error.middleware.js';

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

export const requireAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction) => {
    const token = extractBearerToken(req);
    if (!token) {
      throw new ApiError(
        401,
        'Authentication required. Please sign in.',
        'UNAUTHORIZED'
      );
    }

    const userClient = createUserClient(token);
    const { data, error } = await userClient.auth.getUser(token);

    if (error || !data.user) {
      throw new ApiError(
        401,
        'Your session is invalid or has expired. Please sign in again.',
        'SESSION_EXPIRED'
      );
    }

    const profile = await getOrEnsureProfile(userClient, data.user);
    req.auth = {
      accessToken: token,
      user: data.user,
      profile,
    };

    next();
  }
);
