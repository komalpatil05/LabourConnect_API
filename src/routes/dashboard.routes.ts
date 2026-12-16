import { Router } from 'express';
import {
  getEmployerDashboardController,
  getLabourDashboardController,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

export const dashboardRouter = Router();

dashboardRouter.use(requireAuth);
dashboardRouter.get('/labour', requireRole('labour'), getLabourDashboardController);
dashboardRouter.get('/employer', requireRole('employer'), getEmployerDashboardController);
