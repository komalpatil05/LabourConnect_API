import type { Request, Response } from 'express';
import { extractBearerToken } from '../middleware/auth.middleware.js';
import { asyncHandler } from '../middleware/error.middleware.js';
import {
  getDashboardRouteForRole,
  loginUser,
  logoutUser,
  refreshUserSession,
  registerUser,
  resendConfirmation,
  updateOwnProfile,
} from '../services/auth.service.js';
import {
  loginSchema,
  refreshSchema,
  registerSchema,
  resendConfirmationSchema,
  updateProfileSchema,
} from '../validators/auth.validator.js';

export const registerController = asyncHandler(async (req: Request, res: Response) => {
  const input = registerSchema.parse(req.body);
  const result = await registerUser(input);

  res.status(201).json({
    success: true,
    data: result,
  });
});

export const loginController = asyncHandler(async (req: Request, res: Response) => {
  const input = loginSchema.parse(req.body);
  const result = await loginUser(input);

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const refreshController = asyncHandler(async (req: Request, res: Response) => {
  const input = refreshSchema.parse(req.body);
  const result = await refreshUserSession(input.refreshToken);

  res.status(200).json({
    success: true,
    data: result,
  });
});

export const logoutController = asyncHandler(async (req: Request, res: Response) => {
  const token = extractBearerToken(req);
  await logoutUser(token);

  res.status(200).json({
    success: true,
    data: { message: 'Signed out successfully.' },
  });
});

export const resendConfirmationController = asyncHandler(
  async (req: Request, res: Response) => {
    const input = resendConfirmationSchema.parse(req.body);
    await resendConfirmation(input.email);

    res.status(200).json({
      success: true,
      data: {
        email: input.email,
        message: 'Confirmation email resent.',
      },
    });
  }
);

export const getMeController = asyncHandler(async (req: Request, res: Response) => {
  const auth = req.auth!;
  res.status(200).json({
    success: true,
    data: {
      user: { id: auth.user.id, email: auth.user.email },
      profile: auth.profile,
      dashboardRoute: getDashboardRouteForRole(auth.profile.role),
    },
  });
});

export const getProfileController = asyncHandler(async (req: Request, res: Response) => {
  const auth = req.auth!;
  res.status(200).json({
    success: true,
    data: {
      profile: auth.profile,
    },
  });
});

export const updateProfileController = asyncHandler(async (req: Request, res: Response) => {
  const auth = req.auth!;
  const input = updateProfileSchema.parse(req.body);
  const updatedProfile = await updateOwnProfile(
    auth.accessToken,
    auth.user.id,
    input
  );

  res.status(200).json({
    success: true,
    data: {
      profile: updatedProfile,
    },
  });
});

export const getLabourDashboardController = asyncHandler(
  async (req: Request, res: Response) => {
    const auth = req.auth!;
    res.status(200).json({
      success: true,
      data: {
        role: auth.profile.role,
        profile: auth.profile,
        message: 'Welcome to your Labour dashboard.',
      },
    });
  }
);

export const getEmployerDashboardController = asyncHandler(
  async (req: Request, res: Response) => {
    const auth = req.auth!;
    res.status(200).json({
      success: true,
      data: {
        role: auth.profile.role,
        profile: auth.profile,
        message: 'Welcome to your Employer dashboard.',
      },
    });
  }
);
