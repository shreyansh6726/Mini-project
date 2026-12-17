import mongoose from 'mongoose';
import Application from '../models/applications.js';
import Job from '../models/job.js';
import Resume from '../models/resume.js';
import Interview from '../models/interview.js';

const VALID_APPLICATION_STATUSES = [
  'Applied',
  'ATS Screened',
  'AI Interview Pending',
  'AI Interview Completed',
  'Shortlisted',
  'Rejected',
  'Hired',
];

const buildPlainTextFromResumeDoc = (resumeDoc) => {
  const parts = [];

  if (resumeDoc.header?.fullName) parts.push(resumeDoc.header.fullName);
  if (resumeDoc.targetRole) parts.push(`Target Role: ${resumeDoc.targetRole}`);
  if (resumeDoc.summary) parts.push(`Summary: ${resumeDoc.summary}`);
  if (Array.isArray(resumeDoc.skills) && resumeDoc.skills.length > 0) {
    parts.push(`Skills: ${resumeDoc.skills.join(', ')}`);
  }

  if (Array.isArray(resumeDoc.experience) && resumeDoc.experience.length > 0) {
    parts.push(
      'Experience:\n' +
        resumeDoc.experience
          .map(
            (exp) =>
              `${exp.roleTitle} at ${exp.companyName}: ${(exp.bulletPoints || []).join(' ')}`
          )
          .join('\n')
    );
  }

  if (Array.isArray(resumeDoc.projects) && resumeDoc.projects.length > 0) {
    parts.push(
      'Projects:\n' +
        resumeDoc.projects
          .map(
            (proj) =>
              `${proj.title} (${(proj.techStack || []).join(', ')}): ${(
                proj.bulletPoints || []
              ).join(' ')}`
          )
          .join('\n')
    );
  }

  if (Array.isArray(resumeDoc.education) && resumeDoc.education.length > 0) {
    parts.push(
      'Education:\n' +
        resumeDoc.education
          .map((edu) => `${edu.degree} in ${edu.fieldOfStudy || ''} - ${edu.institutionName}`)
          .join('\n')
    );
  }

  return parts.join('\n\n').trim();
};

// POST /api/applications (Candidate only — submit a job application)
export const submitApplication = async (req, res) => {
  try {
    const candidate = req.user;
    const { jobId, sourceType, resumeId, fileUrl, fileName, extractedText, coverNote } =
      req.body;

    if (!jobId || !mongoose.Types.ObjectId.isValid(jobId)) {
      return res.status(400).json({
        success: false,
        message: 'A valid jobId is required.',
      });
    }

    if (!sourceType || !['uploaded', 'ats-builder'].includes(sourceType)) {
      return res.status(400).json({
        success: false,
        message: 'sourceType must be either "uploaded" or "ats-builder".',
      });
    }

    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found.',
      });
    }

    if (job.status !== 'Open') {
      return res.status(400).json({
        success: false,
        message: `Applications are closed for this job (status: ${job.status}).`,
      });
    }

    if (job.applicationDeadline && new Date(job.applicationDeadline) < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'The application deadline for this job has passed.',
      });
    }

    const existingApplication = await Application.exists({
      jobId,
      candidateId: candidate._id,
    });

    if (existingApplication) {
      return res.status(409).json({
        success: false,
        message: 'You have already applied to this job.',
      });
    }

    const resumePayload = {
      sourceType,
      resumeId: null,
      fileUrl: '',
      fileName: '',
      extractedText: '',
    };

    if (sourceType === 'ats-builder') {
      if (!resumeId || !mongoose.Types.ObjectId.isValid(resumeId)) {
        return res.status(400).json({
          success: false,
          message: 'A valid resumeId is required when sourceType is "ats-builder".',
        });
      }

      const resumeDoc = await Resume.findOne({
        _id: resumeId,
        candidateId: candidate._id,
      });

      if (!resumeDoc) {
        return res.status(404).json({
          success: false,
          message: 'ATS resume not found for your account.',
        });
      }

      resumePayload.resumeId = resumeDoc._id;
      resumePayload.fileName = resumeDoc.title;
      resumePayload.fileUrl = resumeDoc.exportedPdfUrl || '';
      resumePayload.extractedText =
        extractedText?.trim() || buildPlainTextFromResumeDoc(resumeDoc);
    } else {
      if (!fileUrl?.trim()) {
        return res.status(400).json({
          success: false,
          message: 'fileUrl is required when sourceType is "uploaded".',
        });
      }

      resumePayload.fileUrl = fileUrl.trim();
      resumePayload.fileName = fileName?.trim() || 'Uploaded Resume';
      resumePayload.extractedText = extractedText?.trim() || '';
    }

    const application = await Application.create({
      jobId,
      candidateId: candidate._id,
      resume: resumePayload,
      coverNote: coverNote?.trim() || '',
    });

    await Job.findByIdAndUpdate(jobId, { $inc: { applicantsCount: 1 } });

    const safeApplication = await Application.findById(application._id)
      .populate('jobId', 'title companySnapshot workMode employmentType location status')
      .lean();

    return res.status(201).json({
      success: true,
      message: 'Application submitted successfully.',
      data: { application: safeApplication },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'You have already applied to this job.',
      });
    }

    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to submit application.',
    });
  }
};

// GET /api/applications/my-applications (Candidate only — list all submitted applications + ATS match scores)
export const listMyApplications = async (req, res) => {
  try {
    const candidateId = req.user._id;
    const { status, screenedOnly, minScore, sortBy = 'recent', page = 1, limit = 10 } =
      req.query;

    const filter = { candidateId };

    if (status && VALID_APPLICATION_STATUSES.includes(status)) {
      filter.status = status;
    }

    if (screenedOnly === 'true') {
      filter['atsScreening.isScreened'] = true;
    }

    if (minScore !== undefined && minScore !== '') {
      const parsedMin = Number(minScore);
      if (!Number.isNaN(parsedMin)) {
        filter['atsScreening.matchScore'] = { $gte: parsedMin };
      }
    }

    let sortOption = { createdAt: -1 };
    if (sortBy === 'highestScore') {
      sortOption = { 'atsScreening.matchScore': -1, createdAt: -1 };
    } else if (sortBy === 'lowestScore') {
      sortOption = { 'atsScreening.matchScore': 1, createdAt: -1 };
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);
    const skip = (pageNum - 1) * limitNum;

    const [applications, total, statsAgg] = await Promise.all([
      Application.find(filter)
        .populate(
          'jobId',
          'title companySnapshot workMode employmentType location experienceLevel salary status aiConfig.minAtsScoreThreshold aiConfig.aiInterviewEnabled'
        )
        .populate('interviewId', 'status evaluation.overallScore evaluation.recommendation completedAt')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Application.countDocuments(filter),
      Application.aggregate([
        { $match: { candidateId } },
        {
          $group: {
            _id: null,
            totalApplications: { $sum: 1 },
            screenedCount: {
              $sum: { $cond: ['$atsScreening.isScreened', 1, 0] },
            },
            averageMatchScore: { $avg: '$atsScreening.matchScore' },
            highestMatchScore: { $max: '$atsScreening.matchScore' },
          },
        },
      ]),
    ]);

    const rawStats = statsAgg[0] || {
      totalApplications: 0,
      screenedCount: 0,
      averageMatchScore: null,
      highestMatchScore: null,
    };

    return res.status(200).json({
      success: true,
      data: {
        applications,
        atsOverview: {
          totalApplications: rawStats.totalApplications,
          screenedCount: rawStats.screenedCount,
          averageMatchScore:
            typeof rawStats.averageMatchScore === 'number'
              ? Math.round(rawStats.averageMatchScore * 10) / 10
              : null,
          highestMatchScore: rawStats.highestMatchScore ?? null,
        },
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch your applications.',
    });
  }
};

// GET /api/applications/:id (Candidate only — detailed view of one submitted application & ATS feedback)
export const getMyApplicationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid application ID.',
      });
    }

    const application = await Application.findOne({
      _id: id,
      candidateId: req.user._id,
    })
      .populate(
        'jobId',
        'title description companySnapshot workMode employmentType location experienceLevel salary requiredSkills preferredSkills status aiConfig'
      )
      .populate('resume.resumeId', 'title targetRole atsReadinessScore')
      .populate(
        'interviewId',
        'status startedAt completedAt evaluation.overallScore evaluation.strengths evaluation.areasToImprove evaluation.recommendation evaluation.executiveSummary'
      )
      .lean();

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { application },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch application details.',
    });
  }
};

// GET /api/applications/job/:jobId (Recruiter owner only — view all applicants sorted by ATS match score)
export const listJobApplicants = async (req, res) => {
  try {
    const { jobId } = req.params;
    const {
      status,
      screenedOnly,
      minScore,
      sortBy = 'highestScore',
      page = 1,
      limit = 20,
    } = req.query;

    if (!mongoose.Types.ObjectId.isValid(jobId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid job ID.',
      });
    }

    const job = await Job.findById(jobId).select('title postedBy status aiConfig');
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found.',
      });
    }

    if (job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only view applicants for jobs you posted.',
      });
    }

    const filter = { jobId };

    if (status && VALID_APPLICATION_STATUSES.includes(status)) {
      filter.status = status;
    }

    if (screenedOnly === 'true') {
      filter['atsScreening.isScreened'] = true;
    }

    if (minScore !== undefined && minScore !== '') {
      const parsedMin = Number(minScore);
      if (!Number.isNaN(parsedMin)) {
        filter['atsScreening.matchScore'] = { $gte: parsedMin };
      }
    }

    let sortOption = { 'atsScreening.matchScore': -1, createdAt: -1 };
    if (sortBy === 'lowestScore') {
      sortOption = { 'atsScreening.matchScore': 1, createdAt: -1 };
    } else if (sortBy === 'recent') {
      sortOption = { createdAt: -1 };
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (pageNum - 1) * limitNum;

    const [applicants, total, pipelineSummary] = await Promise.all([
      Application.find(filter)
        .populate(
          'candidateId',
          'fullName email phoneNumber location headline skills totalExperienceYears linkedinUrl githubUrl portfolioUrl'
        )
        .populate('resume.resumeId', 'title targetRole atsReadinessScore exportedPdfUrl')
        .populate(
          'interviewId',
          'status completedAt evaluation.overallScore evaluation.recommendation evaluation.executiveSummary'
        )
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Application.countDocuments(filter),
      Application.aggregate([
        { $match: { jobId: new mongoose.Types.ObjectId(jobId) } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const statusCounts = VALID_APPLICATION_STATUSES.reduce((acc, currentStatus) => {
      acc[currentStatus] = 0;
      return acc;
    }, {});

    for (const entry of pipelineSummary) {
      if (entry._id && Object.prototype.hasOwnProperty.call(statusCounts, entry._id)) {
        statusCounts[entry._id] = entry.count;
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        job: {
          _id: job._id,
          title: job.title,
          status: job.status,
          minAtsScoreThreshold: job.aiConfig?.minAtsScoreThreshold ?? 65,
          aiInterviewEnabled: job.aiConfig?.aiInterviewEnabled ?? false,
        },
        applicants,
        statusCounts,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch job applicants.',
    });
  }
};

// PATCH /api/applications/:id/status (Recruiter owner only — update candidate pipeline status)
export const updateApplicationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid application ID.',
      });
    }

    if (!status || !VALID_APPLICATION_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `status must be one of: ${VALID_APPLICATION_STATUSES.join(', ')}.`,
      });
    }

    const application = await Application.findById(id).populate(
      'jobId',
      'title postedBy aiConfig'
    );

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found.',
      });
    }

    if (!application.jobId || application.jobId.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only update applications for jobs you posted.',
      });
    }

    application.status = status;

    // Auto-provision an Interview session if moved to 'AI Interview Pending' without one
    if (status === 'AI Interview Pending' && !application.interviewId) {
      const interview = await Interview.findOneAndUpdate(
        { applicationId: application._id },
        {
          $setOnInsert: {
            applicationId: application._id,
            jobId: application.jobId._id,
            candidateId: application.candidateId,
            status: 'Pending',
          },
        },
        { upsert: true, new: true }
      );
      application.interviewId = interview._id;
    }

    await application.save();

    const updatedApplication = await Application.findById(application._id)
      .populate('candidateId', 'fullName email headline skills totalExperienceYears profilePictureUrl')
      .populate('interviewId', 'status evaluation.overallScore evaluation.recommendation')
      .lean();

    return res.status(200).json({
      success: true,
      message: `Application status updated to "${status}".`,
      data: { application: updatedApplication },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update application status.',
    });
  }
};
