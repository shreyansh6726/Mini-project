import express from 'express';
import {
  screenApplication,
  screenJobApplications,
} from '../controllers/atsController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);

router.post(
  '/screen/:applicationId',
  authorizeRoles('candidate', 'recruiter'),
  screenApplication
);
router.post(
  '/screen-job/:jobId',
  authorizeRoles('recruiter'),
  screenJobApplications
);

export default router;
