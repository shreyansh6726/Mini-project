import express from 'express';
import {
  submitApplication,
  listMyApplications,
  getMyApplicationById,
  listJobApplicants,
  updateApplicationStatus,
} from '../controllers/applicationController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Candidate-protected application endpoints
router.post('/', protect, authorizeRoles('candidate'), submitApplication);
router.get('/my-applications', protect, authorizeRoles('candidate'), listMyApplications);

// Recruiter-protected applicant management endpoints
router.get('/job/:jobId', protect, authorizeRoles('recruiter'), listJobApplicants);
router.patch('/:id/status', protect, authorizeRoles('recruiter'), updateApplicationStatus);

// Candidate single-application detail endpoint
router.get('/:id', protect, authorizeRoles('candidate'), getMyApplicationById);

export default router;
