import express from 'express';
import {
  deleteRecruiterProfileField,
  getRecruiterProfile,
  updateRecruiterProfile,
} from '../controller/recruiterController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('recruiter'));

router.route('/profile')
  .get(getRecruiterProfile)
  .patch(updateRecruiterProfile);

router.delete('/profile/fields/:field', deleteRecruiterProfileField);

export default router;
