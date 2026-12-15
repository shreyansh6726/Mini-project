import mongoose from 'mongoose';
import Application from '../models/applications.js';
import Job from '../models/job.js';
import Resume from '../models/resume.js';
import Candidate from '../models/candidate.js';
import Interview from '../models/interview.js';

const GROQ_CHAT_COMPLETIONS_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';

const normalizeStringArray = (value) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item).trim()).filter(Boolean))];
};

const serializeResumeDocument = (resumeDoc) => {
  if (!resumeDoc) return '';
  const sections = [];

  if (resumeDoc.header?.fullName) sections.push(`Candidate: ${resumeDoc.header.fullName}`);
  if (resumeDoc.targetRole) sections.push(`Target Role: ${resumeDoc.targetRole}`);
  if (resumeDoc.summary) sections.push(`Summary: ${resumeDoc.summary}`);
  if (Array.isArray(resumeDoc.skills) && resumeDoc.skills.length > 0) {
    sections.push(`Skills: ${resumeDoc.skills.join(', ')}`);
  }

  if (Array.isArray(resumeDoc.experience) && resumeDoc.experience.length > 0) {
    const expLines = resumeDoc.experience.map(
      (e) =>
        `- ${e.roleTitle} at ${e.companyName} (${e.isCurrent ? 'Present' : 'Past'}): ${(
          e.bulletPoints || []
        ).join(' ')}`
    );
    sections.push(`Experience:\n${expLines.join('\n')}`);
  }

  if (Array.isArray(resumeDoc.projects) && resumeDoc.projects.length > 0) {
    const projLines = resumeDoc.projects.map(
      (p) =>
        `- ${p.title} [${(p.techStack || []).join(', ')}]: ${(p.bulletPoints || []).join(' ')}`
    );
    sections.push(`Projects:\n${projLines.join('\n')}`);
  }

  if (Array.isArray(resumeDoc.education) && resumeDoc.education.length > 0) {
    const eduLines = resumeDoc.education.map(
      (ed) =>
        `- ${ed.degree} (${ed.fieldOfStudy || 'General'}) - ${ed.institutionName} (${ed.graduationYear})`
    );
    sections.push(`Education:\n${eduLines.join('\n')}`);
  }

  return sections.join('\n\n').trim();
};

const buildResumeTextForApplication = async (application) => {
  if (application.resume?.extractedText?.trim()) {
    return application.resume.extractedText.trim();
  }

  if (application.resume?.resumeId) {
    const resumeDoc = await Resume.findById(application.resume.resumeId).lean();
    const serialized = serializeResumeDocument(resumeDoc);
    if (serialized) return serialized;
  }

  const candidateDoc = await Candidate.findById(application.candidateId)
    .select('fullName headline summary skills totalExperienceYears experience projects education')
    .lean();

  if (candidateDoc) {
    const parts = [
      `Candidate: ${candidateDoc.fullName}`,
      candidateDoc.headline ? `Headline: ${candidateDoc.headline}` : '',
      candidateDoc.summary ? `Summary: ${candidateDoc.summary}` : '',
      candidateDoc.skills?.length ? `Skills: ${candidateDoc.skills.join(', ')}` : '',
      typeof candidateDoc.totalExperienceYears === 'number'
        ? `Experience Years: ${candidateDoc.totalExperienceYears}`
        : '',
    ].filter(Boolean);
    return parts.join('\n');
  }

  return `Resume file: ${application.resume?.fileName || 'Submitted resume'}`;
};

const scoreResumeWithGroq = async ({ job, resumeText, coverNote }) => {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured in environment variables.');
  }

  const systemPrompt =
    'You are an objective, accurate Applicant Tracking System (ATS) resume evaluator. Compare the candidate resume against job requirements and return strictly valid JSON.';

  const userPrompt = `Evaluate this candidate application against the job posting.
Return ONLY valid JSON with this exact shape:
{
  "matchScore": <integer 0 to 100>,
  "matchedSkills": ["<skill present in resume matching job requirements>"],
  "missingSkills": ["<important required or preferred skill missing or weak in resume>"],
  "summary": "<concise 2-4 sentence ATS evaluation explaining alignment, experience fit, and gaps>"
}

Job Details:
- Title: ${job.title}
- Experience Level: ${job.experienceLevel}
- Employment Type: ${job.employmentType} (${job.workMode})
- Required Skills: ${(job.requiredSkills || []).join(', ') || 'None specified'}
- Preferred Skills: ${(job.preferredSkills || []).join(', ') || 'None specified'}
- Minimum ATS Threshold: ${job.aiConfig?.minAtsScoreThreshold ?? 65}
- Job Description: ${(job.description || '').slice(0, 2000)}

Candidate Cover Note:
${coverNote || 'None'}

Candidate Resume Content:
${resumeText.slice(0, 5000)}`;

  const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
      temperature: 0.15,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Groq API error (${response.status}): ${errorBody}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error('Groq returned an empty response during ATS screening.');
  }

  const parsed = JSON.parse(content);
  const rawScore = Number(parsed.matchScore);
  const matchScore = Number.isNaN(rawScore)
    ? 0
    : Math.max(0, Math.min(100, Math.round(rawScore)));

  return {
    matchScore,
    matchedSkills: normalizeStringArray(parsed.matchedSkills),
    missingSkills: normalizeStringArray(parsed.missingSkills),
    summary: String(parsed.summary || '').trim(),
  };
};

const screenSingleApplicationRecord = async (application, job) => {
  const resumeText = await buildResumeTextForApplication(application);
  const screening = await scoreResumeWithGroq({
    job,
    resumeText,
    coverNote: application.coverNote,
  });

  if (!application.resume?.extractedText && resumeText) {
    application.resume.extractedText = resumeText.slice(0, 8000);
  }

  application.atsScreening = {
    isScreened: true,
    matchScore: screening.matchScore,
    matchedSkills: screening.matchedSkills,
    missingSkills: screening.missingSkills,
    summary: screening.summary,
    screenedAt: new Date(),
  };

  const threshold = job.aiConfig?.minAtsScoreThreshold ?? 65;
  const autoAdvanceToInterview =
    Boolean(job.aiConfig?.aiInterviewEnabled) && screening.matchScore >= threshold;

  if (autoAdvanceToInterview) {
    const interview = await Interview.findOneAndUpdate(
      { applicationId: application._id },
      {
        $setOnInsert: {
          applicationId: application._id,
          jobId: job._id,
          candidateId: application.candidateId,
          status: 'Pending',
        },
      },
      { upsert: true, new: true }
    );
    application.interviewId = interview._id;
    if (application.status === 'Applied' || application.status === 'ATS Screened') {
      application.status = 'AI Interview Pending';
    }
  } else if (application.status === 'Applied') {
    application.status = 'ATS Screened';
  }

  await application.save();
  return application;
};

// POST /api/ats/screen/:applicationId (Recruiter job owner or Candidate owner)
export const screenApplication = async (req, res) => {
  try {
    const { applicationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(applicationId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid application ID.',
      });
    }

    const application = await Application.findById(applicationId);
    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found.',
      });
    }

    const job = await Job.findById(application.jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Associated job not found.',
      });
    }

    const userId = req.user._id.toString();
    const isAuthorized =
      (req.userRole === 'candidate' && application.candidateId.toString() === userId) ||
      (req.userRole === 'recruiter' && job.postedBy.toString() === userId);

    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You are not authorized to screen this application.',
      });
    }

    await screenSingleApplicationRecord(application, job);

    const updated = await Application.findById(application._id)
      .populate('jobId', 'title companySnapshot aiConfig')
      .populate('interviewId', 'status')
      .lean();

    return res.status(200).json({
      success: true,
      message: 'ATS resume screening completed.',
      data: { application: updated },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to screen application.',
    });
  }
};

// POST /api/ats/screen-job/:jobId (Recruiter owner only — screen applicants for a job)
export const screenJobApplications = async (req, res) => {
  try {
    const { jobId } = req.params;
    const reScreen = req.query.reScreen === 'true';

    if (!mongoose.Types.ObjectId.isValid(jobId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid job ID.',
      });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found.',
      });
    }

    if (job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only screen applicants for jobs you posted.',
      });
    }

    const query = { jobId };
    if (!reScreen) {
      query['atsScreening.isScreened'] = { $ne: true };
    }

    const applications = await Application.find(query).sort({ createdAt: 1 });

    const results = [];
    for (const app of applications) {
      await screenSingleApplicationRecord(app, job);
      results.push({
        applicationId: app._id,
        candidateId: app.candidateId,
        matchScore: app.atsScreening.matchScore,
        status: app.status,
      });
    }

    return res.status(200).json({
      success: true,
      message: `Screened ${results.length} application(s) for "${job.title}".`,
      data: {
        jobId: job._id,
        screenedCount: results.length,
        results,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to screen job applications.',
    });
  }
};
