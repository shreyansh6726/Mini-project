import express from 'express';
import {
  getInterviewById,
  generateInterviewQuestions,
  evaluateInterviewAnswers,
} from '../controllers/interviewController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/:id', getInterviewById);
router.post(
  '/:id/generate-questions',
  authorizeRoles('candidate', 'recruiter'),
  generateInterviewQuestions
);
router.post('/:id/evaluate', authorizeRoles('candidate'), evaluateInterviewAnswers);

export default router;
