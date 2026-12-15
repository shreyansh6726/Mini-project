import mongoose from 'mongoose';
import Resume from '../models/Resume.js';
import Candidate from '../models/Candidate.js';
import Job from '../models/Job.js';

const VALID_TEMPLATES = [
  'Classic ATS Single-Column',
  'Modern Minimal ATS',
  'Technical Clean ATS',
];

const normalizeStringArray = (value) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item).trim()).filter(Boolean))];
};

const sanitizeExperienceList = (items = []) => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item?.roleTitle?.trim() && item?.companyName?.trim() && item?.fromDate)
    .map((item) => ({
      roleTitle: item.roleTitle.trim(),
      companyName: item.companyName.trim(),
      location: item.location?.trim() || '',
      fromDate: item.fromDate,
      toDate: item.isCurrent ? null : item.toDate || null,
      isCurrent: Boolean(item.isCurrent),
      bulletPoints: normalizeStringArray(item.bulletPoints),
    }));
};

const sanitizeProjectList = (items = []) => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item?.title?.trim())
    .map((item) => ({
      title: item.title.trim(),
      link: item.link?.trim() || '',
      techStack: normalizeStringArray(item.techStack),
      bulletPoints: normalizeStringArray(item.bulletPoints),
    }));
};

const sanitizeEducationList = (items = []) => {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item?.institutionName?.trim() && item?.degree?.trim() && item?.graduationYear)
    .map((item) => ({
      institutionName: item.institutionName.trim(),
      degree: item.degree.trim(),
      fieldOfStudy: item.fieldOfStudy?.trim() || '',
      graduationYear: Number(item.graduationYear),
      scoreOrGpa: item.scoreOrGpa?.trim() || '',
    }));
};

const runSkillGapAnalysis = async ({ resume, targetRole, job }) => {
  const apiKey = process.env.OPENAI_API_KEY;
  const resumeSnapshot = {
    targetRole,
    summary: resume.summary,
    skills: resume.skills,
    experience: resume.experience,
    projects: resume.projects,
    education: resume.education,
    certifications: resume.certifications,
  };

  const jobContext = job
    ? {
        title: job.title,
        requiredSkills: job.requiredSkills,
        preferredSkills: job.preferredSkills,
        experienceLevel: job.experienceLevel,
      }
    : null;

  if (apiKey) {
    const prompt = `You are an ATS resume optimization and career skill-gap engine.
Evaluate the candidate's structured resume for the target role${job ? ' and target job' : ''}.
Return ONLY valid JSON with this exact shape:
{
  "atsReadinessScore": <integer 0-100>,
  "skillSuggestions": [
    {
      "skill": "<missing or weak technical/domain skill>",
      "priority": "High" | "Medium" | "Low",
      "reason": "<why this skill matters for ATS and role fit>",
      "suggestedLearningFocus": "<concrete project, concept, or bullet improvement>"
    }
  ]
}

Resume JSON:
${JSON.stringify(resumeSnapshot)}

${jobContext ? `Target Job JSON:\n${JSON.stringify(jobContext)}` : ''}`;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (response.ok) {
      const data = await response.json();
      const rawContent = data.choices?.[0]?.message?.content;
      if (rawContent) {
        const parsed = JSON.parse(rawContent);
        const boundedScore = Math.max(0, Math.min(100, Math.round(Number(parsed.atsReadinessScore) || 0)));
        const validPriorities = ['High', 'Medium', 'Low'];
        const cleanedSuggestions = Array.isArray(parsed.skillSuggestions)
          ? parsed.skillSuggestions
              .filter((s) => s?.skill?.trim())
              .slice(0, 10)
              .map((s) => ({
                skill: s.skill.trim(),
                priority: validPriorities.includes(s.priority) ? s.priority : 'Medium',
                reason: s.reason?.trim() || '',
                suggestedLearningFocus: s.suggestedLearningFocus?.trim() || '',
              }))
          : [];

        return {
          atsReadinessScore: boundedScore,
          skillSuggestions: cleanedSuggestions,
        };
      }
    }
  }

  // Deterministic fallback when no LLM API key is configured
  const existingSkillsLower = new Set((resume.skills || []).map((s) => s.toLowerCase()));
  const suggestions = [];

  if (job) {
    for (const reqSkill of job.requiredSkills || []) {
      if (!existingSkillsLower.has(reqSkill.toLowerCase())) {
        suggestions.push({
          skill: reqSkill,
          priority: 'High',
          reason: `Listed as a required skill for ${job.title}.`,
          suggestedLearningFocus: `Add hands-on project or work bullet points demonstrating ${reqSkill}.`,
        });
      }
    }

    for (const prefSkill of job.preferredSkills || []) {
      if (!existingSkillsLower.has(prefSkill.toLowerCase())) {
        suggestions.push({
          skill: prefSkill,
          priority: 'Medium',
          reason: `Listed as a preferred skill for ${job.title}.`,
          suggestedLearningFocus: `Build a small implementation or highlight familiarity with ${prefSkill}.`,
        });
      }
    }
  }

  let score = 40;
  if (resume.summary?.trim()) score += 10;
  if ((resume.skills || []).length >= 5) score += 15;
  if ((resume.experience || []).length > 0) score += 15;
  if ((resume.projects || []).length > 0) score += 10;
  if ((resume.education || []).length > 0) score += 10;
  score = Math.max(0, Math.min(100, score - suggestions.filter((s) => s.priority === 'High').length * 5));

  return {
    atsReadinessScore: score,
    skillSuggestions: suggestions.slice(0, 10),
  };
};

// POST /api/resumes (Candidate only — create an ATS-friendly resume)
export const createResume = async (req, res) => {
  try {
    const candidate = req.user;
    const {
      title,
      targetRole,
      templateName,
      header,
      summary,
      skills,
      experience,
      projects,
      education,
      certifications,
    } = req.body;

    const fullName = header?.fullName?.trim() || candidate.fullName;
    const email = header?.email?.trim() || candidate.email;

    if (!fullName || !email) {
      return res.status(400).json({
        success: false,
        message: 'header.fullName and header.email are required.',
      });
    }

    const resume = await Resume.create({
      candidateId: candidate._id,
      title: title?.trim() || 'My ATS Resume',
      targetRole: targetRole?.trim() || candidate.headline || '',
      templateName: VALID_TEMPLATES.includes(templateName)
        ? templateName
        : 'Classic ATS Single-Column',
      header: {
        fullName,
        email,
        phoneNumber: header?.phoneNumber?.trim() ?? candidate.phoneNumber ?? '',
        location: header?.location?.trim() ?? candidate.location?.city ?? '',
        linkedinUrl: header?.linkedinUrl?.trim() ?? candidate.linkedinUrl ?? '',
        githubUrl: header?.githubUrl?.trim() ?? candidate.githubUrl ?? '',
        portfolioUrl: header?.portfolioUrl?.trim() ?? candidate.portfolioUrl ?? '',
      },
      summary: summary?.trim() || '',
      skills: skills !== undefined ? normalizeStringArray(skills) : candidate.skills || [],
      experience: sanitizeExperienceList(experience),
      projects: sanitizeProjectList(projects),
      education: sanitizeEducationList(education),
      certifications: normalizeStringArray(certifications),
    });

    await Candidate.findByIdAndUpdate(candidate._id, {
      $addToSet: { atsResumes: resume._id },
    });

    return res.status(201).json({
      success: true,
      message: 'ATS resume created successfully.',
      data: { resume },
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to create ATS resume.',
    });
  }
};

// GET /api/resumes (Candidate only — list all resumes owned by candidate)
export const listMyResumes = async (req, res) => {
  try {
    const resumes = await Resume.find({ candidateId: req.user._id })
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: { resumes },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch resumes.',
    });
  }
};

// GET /api/resumes/:id (Candidate owner only)
export const getResumeById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid resume ID.',
      });
    }

    const resume = await Resume.findOne({
      _id: id,
      candidateId: req.user._id,
    }).lean();

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: 'Resume not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { resume },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch resume.',
    });
  }
};

// PATCH /api/resumes/:id (Candidate owner only — update resume sections)
export const updateResume = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid resume ID.',
      });
    }

    const resume = await Resume.findOne({
      _id: id,
      candidateId: req.user._id,
    });

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: 'Resume not found.',
      });
    }

    if (req.body.title !== undefined) resume.title = req.body.title.trim();
    if (req.body.targetRole !== undefined) resume.targetRole = req.body.targetRole.trim();
    if (req.body.templateName !== undefined && VALID_TEMPLATES.includes(req.body.templateName)) {
      resume.templateName = req.body.templateName;
    }
    if (req.body.summary !== undefined) resume.summary = req.body.summary.trim();
    if (req.body.exportedPdfUrl !== undefined) {
      resume.exportedPdfUrl = req.body.exportedPdfUrl.trim();
    }

    if (req.body.header !== undefined) {
      resume.header = {
        fullName: req.body.header.fullName?.trim() ?? resume.header.fullName,
        email: req.body.header.email?.trim() ?? resume.header.email,
        phoneNumber: req.body.header.phoneNumber?.trim() ?? resume.header.phoneNumber,
        location: req.body.header.location?.trim() ?? resume.header.location,
        linkedinUrl: req.body.header.linkedinUrl?.trim() ?? resume.header.linkedinUrl,
        githubUrl: req.body.header.githubUrl?.trim() ?? resume.header.githubUrl,
        portfolioUrl: req.body.header.portfolioUrl?.trim() ?? resume.header.portfolioUrl,
      };
    }

    if (req.body.skills !== undefined) {
      resume.skills = normalizeStringArray(req.body.skills);
    }
    if (req.body.experience !== undefined) {
      resume.experience = sanitizeExperienceList(req.body.experience);
    }
    if (req.body.projects !== undefined) {
      resume.projects = sanitizeProjectList(req.body.projects);
    }
    if (req.body.education !== undefined) {
      resume.education = sanitizeEducationList(req.body.education);
    }
    if (req.body.certifications !== undefined) {
      resume.certifications = normalizeStringArray(req.body.certifications);
    }

    await resume.save();

    return res.status(200).json({
      success: true,
      message: 'Resume updated successfully.',
      data: { resume },
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to update resume.',
    });
  }
};

// POST /api/resumes/:id/analyze (Candidate owner only — generate ATS readiness score & skill gap suggestions)
export const analyzeResumeSkillGaps = async (req, res) => {
  try {
    const { id } = req.params;
    const { targetRole, jobId } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid resume ID.',
      });
    }

    const resume = await Resume.findOne({
      _id: id,
      candidateId: req.user._id,
    });

    if (!resume) {
      return res.status(404).json({
        success: false,
        message: 'Resume not found.',
      });
    }

    let job = null;
    if (jobId) {
      if (!mongoose.Types.ObjectId.isValid(jobId)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid jobId.',
        });
      }
      job = await Job.findById(jobId).select(
        'title requiredSkills preferredSkills experienceLevel'
      );
      if (!job) {
        return res.status(404).json({
          success: false,
          message: 'Target job not found.',
        });
      }
    }

    const effectiveTargetRole =
      targetRole?.trim() || job?.title || resume.targetRole || 'Software Engineer';

    if (targetRole?.trim()) {
      resume.targetRole = targetRole.trim();
    } else if (!resume.targetRole && job?.title) {
      resume.targetRole = job.title;
    }

    const { atsReadinessScore, skillSuggestions } = await runSkillGapAnalysis({
      resume,
      targetRole: effectiveTargetRole,
      job,
    });

    resume.atsReadinessScore = atsReadinessScore;
    resume.skillSuggestions = skillSuggestions;
    await resume.save();

    return res.status(200).json({
      success: true,
      message: 'ATS readiness and skill gap analysis completed.',
      data: {
        resumeId: resume._id,
        targetRole: resume.targetRole,
        atsReadinessScore: resume.atsReadinessScore,
        skillSuggestions: resume.skillSuggestions,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to analyze resume skill gaps.',
    });
  }
};

// DELETE /api/resumes/:id (Candidate owner only)
export const deleteResume = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid resume ID.',
      });
    }

    const deleted = await Resume.findOneAndDelete({
      _id: id,
      candidateId: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: 'Resume not found.',
      });
    }

    await Candidate.findByIdAndUpdate(req.user._id, {
      $pull: { atsResumes: deleted._id },
    });

    return res.status(200).json({
      success: true,
      message: 'Resume deleted successfully.',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to delete resume.',
    });
  }
};
