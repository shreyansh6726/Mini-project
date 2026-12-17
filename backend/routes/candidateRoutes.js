import express from 'express';
import {
  deleteCandidateProfileField,
  getCandidateProfile,
  updateCandidateProfile,
} from '../controller/candidateController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('candidate'));

router.route('/profile')
  .get(getCandidateProfile)
  .patch(updateCandidateProfile);

router.delete('/profile/fields/:field', deleteCandidateProfileField);

export default router;
