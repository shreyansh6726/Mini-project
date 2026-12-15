import express from 'express';
import {
  createJob,
  listJobs,
  getMyJobs,
  getJobById,
  updateJob,
  closeJob,
} from '../controllers/jobController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Recruiter-protected job management endpoints
router.get('/my-jobs', protect, authorizeRoles('recruiter'), getMyJobs);
router.post('/', protect, authorizeRoles('recruiter'), createJob);
router.patch('/:id', protect, authorizeRoles('recruiter'), updateJob);
router.patch('/:id/close', protect, authorizeRoles('recruiter'), closeJob);

// Public job board endpoints
router.get('/', listJobs);
router.get('/:id', getJobById);

export default router;
