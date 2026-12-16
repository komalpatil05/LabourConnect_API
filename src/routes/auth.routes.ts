import { Router } from 'express';
import {
  getMeController,
  loginController,
  logoutController,
  refreshController,
  registerController,
  resendConfirmationController,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const authRouter = Router();

authRouter.post('/register', registerController);
authRouter.post('/login', loginController);
authRouter.post('/refresh', refreshController);
authRouter.post('/logout', logoutController);
authRouter.post('/resend-confirmation', resendConfirmationController);
authRouter.get('/me', requireAuth, getMeController);
