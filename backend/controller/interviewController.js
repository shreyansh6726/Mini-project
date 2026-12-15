import mongoose from 'mongoose';
import Interview from '../models/interview.js';
import Application from '../models/applications.js';
import Job from '../models/job.js';

const GROQ_CHAT_COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';

const callGroqJson = async ({ systemPrompt, userPrompt, temperature = 0.3 }) => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured in environment variables.');
  }

  const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
      temperature,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Groq API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error('Groq returned an empty response.');
  }

  return JSON.parse(content);
};

const hasInterviewAccess = (interview, user, userRole) => {
  const userId = user._id.toString();
  if (userRole === 'candidate') {
    return interview.candidateId?.toString() === userId;
  }
  if (userRole === 'recruiter') {
    return interview.jobId?.postedBy?.toString() === userId;
  }
  return false;
};

// GET /api/interviews/:id (Candidate owner or Recruiter job owner)
export const getInterviewById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid interview ID.',
      });
    }

    const interview = await Interview.findById(id)
      .populate('jobId', 'title postedBy employmentType workMode requiredSkills preferredSkills')
      .populate('candidateId', 'fullName email headline skills')
      .populate('applicationId', 'status atsScreening.matchScore')
      .lean();

    if (!interview) {
      return res.status(404).json({
        success: false,
        message: 'Interview session not found.',
      });
    }

    if (!hasInterviewAccess(interview, req.user, req.userRole)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You do not have access to this interview.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { interview },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch interview session.',
    });
  }
};

// POST /api/interviews/:id/generate-questions (Candidate owner or Recruiter job owner)
export const generateInterviewQuestions = async (req, res) => {
  try {
    const { id } = req.params;
    const questionCount = Math.min(Math.max(parseInt(req.body?.questionCount, 10) || 5, 3), 10);

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid interview ID.',
      });
    }

    const interview = await Interview.findById(id);
    if (!interview) {
      return res.status(404).json({
        success: false,
        message: 'Interview session not found.',
      });
    }

    const [job, application] = await Promise.all([
      Job.findById(interview.jobId).lean(),
      Application.findById(interview.applicationId).lean(),
    ]);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Associated job not found.',
      });
    }

    const userId = req.user._id.toString();
    const isAllowed =
      (req.userRole === 'candidate' && interview.candidateId.toString() === userId) ||
      (req.userRole === 'recruiter' && job.postedBy.toString() === userId);

    if (!isAllowed) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You cannot generate questions for this interview.',
      });
    }

    const validCategories = ['Technical', 'Behavioral', 'System Design', 'Role Specific'];
    const validDifficulties = ['Easy', 'Medium', 'Hard'];

    const systemPrompt =
      'You are an experienced technical and hiring interviewer. Generate structured, fair, role-relevant interview questions and return strictly valid JSON.';

    const userPrompt = `Create ${questionCount} interview questions for the role below.
Return ONLY valid JSON with this exact shape:
{
  "questions": [
    {
      "questionText": "<clear interview question>",
      "category": "Technical" | "Behavioral" | "System Design" | "Role Specific",
      "difficulty": "Easy" | "Medium" | "Hard",
      "expectedKeyPoints": ["<key point 1>", "<key point 2>"]
    }
  ]
}

Job Title: ${job.title}
Experience Level: ${job.experienceLevel}
Required Skills: ${(job.requiredSkills || []).join(', ') || 'Not specified'}
Preferred Skills: ${(job.preferredSkills || []).join(', ') || 'Not specified'}
Custom Interview Notes: ${job.aiConfig?.customInterviewNotes || 'None'}
Job Description Summary: ${(job.description || '').slice(0, 1200)}
Candidate ATS Screening Gaps: ${(application?.atsScreening?.missingSkills || []).join(', ') || 'None'}
Candidate Resume Excerpt: ${(application?.resume?.extractedText || '').slice(0, 1500)}`;

    const parsed = await callGroqJson({
      systemPrompt,
      userPrompt,
      temperature: 0.4,
    });

    const formattedQuestions = Array.isArray(parsed.questions)
      ? parsed.questions
          .filter((q) => q?.questionText?.trim())
          .slice(0, questionCount)
          .map((q) => ({
            questionText: q.questionText.trim(),
            category: validCategories.includes(q.category) ? q.category : 'Technical',
            difficulty: validDifficulties.includes(q.difficulty) ? q.difficulty : 'Medium',
            expectedKeyPoints: Array.isArray(q.expectedKeyPoints)
              ? q.expectedKeyPoints.map((pt) => String(pt).trim()).filter(Boolean)
              : [],
            candidateAnswer: '',
            aiFeedback: '',
            score: null,
            timeTakenSeconds: 0,
            answeredAt: null,
          }))
      : [];

    if (formattedQuestions.length === 0) {
      return res.status(502).json({
        success: false,
        message: 'Failed to generate valid interview questions.',
      });
    }

    interview.questions = formattedQuestions;
    interview.status = 'In Progress';
    if (!interview.startedAt) {
      interview.startedAt = new Date();
    }

    await interview.save();

    return res.status(200).json({
      success: true,
      message: 'Interview questions generated successfully.',
      data: { interview },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to generate interview questions.',
    });
  }
};

// POST /api/interviews/:id/evaluate (Candidate owner — submit answers and get AI grading & overall evaluation)
export const evaluateInterviewAnswers = async (req, res) => {
  try {
    const { id } = req.params;
    const { answers } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid interview ID.',
      });
    }

    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'answers array is required.',
      });
    }

    const interview = await Interview.findById(id);
    if (!interview) {
      return res.status(404).json({
        success: false,
        message: 'Interview session not found.',
      });
    }

    if (interview.candidateId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Only the candidate assigned to this interview can submit answers.',
      });
    }

    if (!Array.isArray(interview.questions) || interview.questions.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Generate interview questions before submitting answers.',
      });
    }

    const job = await Job.findById(interview.jobId).lean();

    const answerByIndex = new Map();
    for (const item of answers) {
      if (typeof item?.questionIndex === 'number' && item.questionIndex >= 0) {
        answerByIndex.set(item.questionIndex, {
          answerText: String(item.answerText || '').trim(),
          timeTakenSeconds: Math.max(0, Number(item.timeTakenSeconds) || 0),
        });
      }
    }

    const now = new Date();
    const qaForGrading = interview.questions.map((q, index) => {
      const incoming = answerByIndex.get(index);
      const answerText = incoming ? incoming.answerText : q.candidateAnswer || '';
      const timeTakenSeconds = incoming
        ? incoming.timeTakenSeconds
        : q.timeTakenSeconds || 0;

      if (incoming) {
        q.candidateAnswer = answerText;
        q.timeTakenSeconds = timeTakenSeconds;
        q.answeredAt = now;
      }

      return {
        questionIndex: index,
        category: q.category,
        difficulty: q.difficulty,
        questionText: q.questionText,
        expectedKeyPoints: q.expectedKeyPoints || [],
        candidateAnswer: answerText,
      };
    });

    const systemPrompt =
      'You are a strict, objective technical interviewer and hiring evaluator. Grade each candidate answer from 0 to 10 and provide an overall hiring evaluation in strictly valid JSON.';

    const userPrompt = `Evaluate the candidate's interview answers for the target role.
Return ONLY valid JSON with this exact shape:
{
  "questionGrades": [
    {
      "questionIndex": <integer>,
      "score": <number 0 to 10>,
      "aiFeedback": "<concise, actionable feedback on accuracy, depth, and missing key points>"
    }
  ],
  "evaluation": {
    "overallScore": <number 0 to 100>,
    "strengths": ["<strength 1>", "<strength 2>"],
    "areasToImprove": ["<area 1>", "<area 2>"],
    "recommendation": "Strong Hire" | "Hire" | "Maybe" | "No Hire",
    "executiveSummary": "<2-4 sentence summary for the hiring team>"
  }
}

Role Title: ${job?.title || 'Role'}
Experience Level: ${job?.experienceLevel || 'Not specified'}
Required Skills: ${(job?.requiredSkills || []).join(', ') || 'Not specified'}

Questions and Candidate Answers:
${JSON.stringify(qaForGrading)}`;

    const gradedResult = await callGroqJson({
      systemPrompt,
      userPrompt,
      temperature: 0.2,
    });

    const gradeMap = new Map();
    if (Array.isArray(gradedResult.questionGrades)) {
      for (const grade of gradedResult.questionGrades) {
        if (typeof grade?.questionIndex === 'number') {
          const clampedScore = Math.max(0, Math.min(10, Number(grade.score) || 0));
          gradeMap.set(grade.questionIndex, {
            score: Math.round(clampedScore * 10) / 10,
            aiFeedback: String(grade.aiFeedback || '').trim(),
          });
        }
      }
    }

    let totalScoreSum = 0;
    let gradedCount = 0;

    interview.questions.forEach((question, index) => {
      const gradeEntry = gradeMap.get(index);
      if (gradeEntry) {
        question.score = gradeEntry.score;
        question.aiFeedback = gradeEntry.aiFeedback;
        totalScoreSum += gradeEntry.score;
        gradedCount += 1;
      } else if (typeof question.score === 'number') {
        totalScoreSum += question.score;
        gradedCount += 1;
      }
    });

    const computedOverallFromQuestions =
      gradedCount > 0 ? Math.round((totalScoreSum / (gradedCount * 10)) * 100) : 0;

    const rawOverall = gradedResult.evaluation?.overallScore;
    const finalOverallScore =
      typeof rawOverall === 'number' && !Number.isNaN(rawOverall)
        ? Math.max(0, Math.min(100, Math.round(rawOverall)))
        : computedOverallFromQuestions;

    const validRecommendations = ['Strong Hire', 'Hire', 'Maybe', 'No Hire'];
    const rawRec = gradedResult.evaluation?.recommendation;

    interview.evaluation = {
      overallScore: finalOverallScore,
      strengths: Array.isArray(gradedResult.evaluation?.strengths)
        ? gradedResult.evaluation.strengths.map((s) => String(s).trim()).filter(Boolean)
        : [],
      areasToImprove: Array.isArray(gradedResult.evaluation?.areasToImprove)
        ? gradedResult.evaluation.areasToImprove.map((a) => String(a).trim()).filter(Boolean)
        : [],
      recommendation: validRecommendations.includes(rawRec) ? rawRec : 'Maybe',
      executiveSummary: String(gradedResult.evaluation?.executiveSummary || '').trim(),
    };

    interview.status = 'Completed';
    interview.completedAt = new Date();
    await interview.save();

    await Application.findByIdAndUpdate(interview.applicationId, {
      status: 'AI Interview Completed',
      interviewId: interview._id,
    });

    return res.status(200).json({
      success: true,
      message: 'Interview evaluated successfully.',
      data: { interview },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to evaluate interview answers.',
    });
  }
};
