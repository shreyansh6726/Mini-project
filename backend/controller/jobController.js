import mongoose from 'mongoose';
import Job from '../models/job.js';
import Recruiter from '../models/recruiter.js';
import Application from '../models/applications.js';

const normalizeStringArray = (value) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.map((item) => String(item).trim()).filter(Boolean))];
};

// POST /api/jobs (Recruiter only)
export const createJob = async (req, res) => {
  try {
    const recruiter = req.user;
    const {
      title,
      description,
      employmentType,
      workMode,
      location,
      experienceLevel,
      salary,
      requiredSkills,
      preferredSkills,
      aiConfig,
      applicationDeadline,
      status,
    } = req.body;

    if (!title?.trim() || !description?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Job title and description are required.',
      });
    }

    const companySnapshot = {
      name: recruiter.company?.name || '',
      logoUrl: recruiter.company?.logoUrl || '',
      location:
        location?.city && location?.country
          ? `${location.city.trim()}, ${location.country.trim()}`
          : location?.city?.trim() ||
            location?.country?.trim() ||
            (recruiter.company?.headquarters?.city
              ? `${recruiter.company.headquarters.city}${
                  recruiter.company.headquarters.country
                    ? `, ${recruiter.company.headquarters.country}`
                    : ''
                }`
              : ''),
    };

    const job = await Job.create({
      postedBy: recruiter._id,
      companySnapshot,
      title: title.trim(),
      description: description.trim(),
      employmentType: employmentType || 'Full-Time',
      workMode: workMode || 'Hybrid',
      location: {
        city: location?.city?.trim() || '',
        country: location?.country?.trim() || '',
      },
      experienceLevel: experienceLevel || 'Fresher / Entry Level',
      salary: {
        min: salary?.min ?? null,
        max: salary?.max ?? null,
        currency: salary?.currency?.trim() || 'INR',
        payPeriod: salary?.payPeriod || 'Yearly',
        isDisclosed: salary?.isDisclosed ?? true,
      },
      requiredSkills: normalizeStringArray(requiredSkills),
      preferredSkills: normalizeStringArray(preferredSkills),
      aiConfig: {
        minAtsScoreThreshold: aiConfig?.minAtsScoreThreshold ?? 65,
        aiInterviewEnabled: aiConfig?.aiInterviewEnabled ?? false,
        customInterviewNotes: aiConfig?.customInterviewNotes?.trim() || '',
      },
      status: status && ['Open', 'Paused', 'Closed'].includes(status) ? status : 'Open',
      applicationDeadline: applicationDeadline || null,
    });

    await Recruiter.findByIdAndUpdate(recruiter._id, {
      $addToSet: { postedJobs: job._id },
    });

    return res.status(201).json({
      success: true,
      message: 'Job created successfully.',
      data: { job },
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
      message: 'Failed to create job.',
    });
  }
};

// GET /api/jobs (Public / Candidate / Recruiter listing with filters & pagination)
export const listJobs = async (req, res) => {
  try {
    const {
      search,
      workMode,
      employmentType,
      experienceLevel,
      skill,
      postedBy,
      status,
      page = 1,
      limit = 10,
    } = req.query;

    const filter = {};

    // Default to Open jobs unless a specific status is requested
    if (status && ['Open', 'Paused', 'Closed'].includes(status)) {
      filter.status = status;
    } else if (!postedBy) {
      filter.status = 'Open';
    }

    if (workMode && ['Remote', 'Hybrid', 'On-Site'].includes(workMode)) {
      filter.workMode = workMode;
    }

    if (
      employmentType &&
      ['Full-Time', 'Part-Time', 'Internship', 'Contract'].includes(employmentType)
    ) {
      filter.employmentType = employmentType;
    }

    if (
      experienceLevel &&
      ['Fresher / Entry Level', 'Mid Level', 'Senior', 'Lead'].includes(experienceLevel)
    ) {
      filter.experienceLevel = experienceLevel;
    }

    if (postedBy) {
      if (!mongoose.Types.ObjectId.isValid(postedBy)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid recruiter ID in postedBy filter.',
        });
      }
      filter.postedBy = postedBy;
    }

    if (skill?.trim()) {
      const skillRegex = new RegExp(skill.trim(), 'i');
      filter.$or = [{ requiredSkills: skillRegex }, { preferredSkills: skillRegex }];
    }

    if (search?.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      const searchClauses = [
        { title: searchRegex },
        { description: searchRegex },
        { 'companySnapshot.name': searchRegex },
        { requiredSkills: searchRegex },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchClauses }];
        delete filter.$or;
      } else {
        filter.$or = searchClauses;
      }
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);
    const skip = (pageNum - 1) * limitNum;

    const [jobs, total] = await Promise.all([
      Job.find(filter)
        .populate('postedBy', 'fullName designation company.name company.logoUrl isVerified')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      Job.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        jobs,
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
      message: 'Failed to fetch jobs.',
    });
  }
};

// GET /api/jobs/:id
export const getJobById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid job ID.',
      });
    }

    const job = await Job.findById(id).populate(
      'postedBy',
      'fullName designation company.name company.website company.about company.logoUrl isVerified'
    );

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { job },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch job details.',
    });
  }
};

// PATCH /api/jobs/:id (Recruiter owner only)
export const updateJob = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid job ID.',
      });
    }

    const job = await Job.findById(id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found.',
      });
    }

    if (job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only update jobs you posted.',
      });
    }

    const allowedFields = [
      'title',
      'description',
      'employmentType',
      'workMode',
      'experienceLevel',
      'status',
      'applicationDeadline',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        job[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
      }
    }

    if (req.body.location !== undefined) {
      job.location = {
        city: req.body.location?.city?.trim() ?? job.location?.city ?? '',
        country: req.body.location?.country?.trim() ?? job.location?.country ?? '',
      };
      job.companySnapshot.location =
        job.location.city && job.location.country
          ? `${job.location.city}, ${job.location.country}`
          : job.location.city || job.location.country || job.companySnapshot.location;
    }

    if (req.body.salary !== undefined) {
      job.salary = {
        min: req.body.salary?.min ?? job.salary?.min ?? null,
        max: req.body.salary?.max ?? job.salary?.max ?? null,
        currency: req.body.salary?.currency?.trim() ?? job.salary?.currency ?? 'INR',
        payPeriod: req.body.salary?.payPeriod ?? job.salary?.payPeriod ?? 'Yearly',
        isDisclosed: req.body.salary?.isDisclosed ?? job.salary?.isDisclosed ?? true,
      };
    }

    if (req.body.requiredSkills !== undefined) {
      job.requiredSkills = normalizeStringArray(req.body.requiredSkills);
    }

    if (req.body.preferredSkills !== undefined) {
      job.preferredSkills = normalizeStringArray(req.body.preferredSkills);
    }

    if (req.body.aiConfig !== undefined) {
      job.aiConfig = {
        minAtsScoreThreshold:
          req.body.aiConfig?.minAtsScoreThreshold ?? job.aiConfig?.minAtsScoreThreshold ?? 65,
        aiInterviewEnabled:
          req.body.aiConfig?.aiInterviewEnabled ?? job.aiConfig?.aiInterviewEnabled ?? false,
        customInterviewNotes:
          req.body.aiConfig?.customInterviewNotes?.trim() ??
          job.aiConfig?.customInterviewNotes ??
          '',
      };
    }

    await job.save();

    return res.status(200).json({
      success: true,
      message: 'Job updated successfully.',
      data: { job },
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
      message: 'Failed to update job.',
    });
  }
};

// PATCH /api/jobs/:id/close (Recruiter owner only)
export const closeJob = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid job ID.',
      });
    }

    const job = await Job.findById(id);

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found.',
      });
    }

    if (job.postedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You can only close jobs you posted.',
      });
    }

    job.status = 'Closed';
    await job.save();

    return res.status(200).json({
      success: true,
      message: 'Job closed successfully.',
      data: { job },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to close job.',
    });
  }
};

// GET /api/jobs/my-jobs (Recruiter only — lists all of their jobs across Open, Paused, and Closed)
export const getMyJobs = async (req, res) => {
  try {
    const recruiterId = req.user._id;
    const { status, search, page = 1, limit = 10 } = req.query;

    const filter = { postedBy: recruiterId };

    if (status && ['Open', 'Paused', 'Closed'].includes(status)) {
      filter.status = status;
    }

    if (search?.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { title: searchRegex },
        { requiredSkills: searchRegex },
        { 'location.city': searchRegex },
      ];
    }

    const pageNum = Math.max(parseInt(page, 10) || 1, 1);
    const limitNum = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);
    const skip = (pageNum - 1) * limitNum;

    const [jobs, total, statusSummary] = await Promise.all([
      Job.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      Job.countDocuments(filter),
      Job.aggregate([
        { $match: { postedBy: recruiterId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    // Import Application dynamically or at top of file:
    // import Application from '../models/applications.js';
    const jobIds = jobs.map((job) => job._id);
    const applicantCountsAgg =
      jobIds.length > 0
        ? await Application.aggregate([
            { $match: { jobId: { $in: jobIds } } },
            { $group: { _id: '$jobId', totalApplicants: { $sum: 1 } } },
          ])
        : [];

    const applicantCountMap = new Map(
      applicantCountsAgg.map((item) => [item._id.toString(), item.totalApplicants])
    );

    const jobsWithCounts = jobs.map((job) => {
      const liveApplicantsCount = applicantCountMap.get(job._id.toString());
      return {
        ...job,
        applicantsCount:
          typeof liveApplicantsCount === 'number'
            ? liveApplicantsCount
            : job.applicantsCount ?? 0,
      };
    });

    const countsByStatus = {
      Open: 0,
      Paused: 0,
      Closed: 0,
    };

    for (const item of statusSummary) {
      if (item._id && Object.prototype.hasOwnProperty.call(countsByStatus, item._id)) {
        countsByStatus[item._id] = item.count;
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        jobs: jobsWithCounts,
        statusSummary: {
          ...countsByStatus,
          totalAllStatuses:
            countsByStatus.Open + countsByStatus.Paused + countsByStatus.Closed,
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
      message: 'Failed to fetch recruiter jobs.',
    });
  }
};
