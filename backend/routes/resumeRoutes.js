import express from 'express';
import {
  analyzeResumeSkillGaps,
  createResume,
  deleteResume,
  getResumeById,
  listMyResumes,
  updateResume,
} from '../controller/resumeController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect, authorizeRoles('candidate'));

router.route('/')
  .get(listMyResumes)
  .post(createResume);

router.route('/:id')
  .get(getResumeById)
  .patch(updateResume)
  .delete(deleteResume);

router.post('/:id/analyze', analyzeResumeSkillGaps);

export default router;
