import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '../models/auth.model.js';
import { ApiError } from './error.middleware.js';

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      next(
        new ApiError(
          401,
          'Authentication required. Please sign in.',
          'UNAUTHORIZED'
        )
      );
      return;
    }

    if (!allowedRoles.includes(req.auth.profile.role)) {
      next(
        new ApiError(
          403,
          `Access denied. This resource requires role: ${allowedRoles.join(' or ')}.`,
          'FORBIDDEN'
        )
      );
      return;
    }

    next();
  };
}
