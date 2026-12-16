import { Router } from 'express';
import {
  getProfileController,
  updateProfileController,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export const profileRouter = Router();

profileRouter.use(requireAuth);
profileRouter.get('/', getProfileController);
profileRouter.patch('/', updateProfileController);
