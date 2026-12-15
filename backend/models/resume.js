import mongoose from 'mongoose';

// Sub-schema (like a C struct) for Experience entries inside an ATS resume
const resumeExperienceSchema = new mongoose.Schema({
  roleTitle: {
    type: String,
    required: true,
    trim: true,
  },
  companyName: {
    type: String,
    required: true,
    trim: true,
  },
  location: {
    type: String,
    trim: true,
    default: '',
  },
  fromDate: {
    type: Date,
    required: true,
  },
  toDate: {
    type: Date,
    default: null, // null if current role
  },
  isCurrent: {
    type: Boolean,
    default: false,
  },
  bulletPoints: [
    {
      type: String,
      trim: true,
    },
  ],
});

// Sub-schema for Projects inside an ATS resume
const resumeProjectSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  link: {
    type: String,
    trim: true,
    default: '',
  },
  techStack: [
    {
      type: String,
      trim: true,
    },
  ],
  bulletPoints: [
    {
      type: String,
      trim: true,
    },
  ],
});

// Sub-schema for Education entries inside an ATS resume
const resumeEducationSchema = new mongoose.Schema({
  institutionName: {
    type: String,
    required: true,
    trim: true,
  },
  degree: {
    type: String,
    required: true,
    trim: true,
  },
  fieldOfStudy: {
    type: String,
    trim: true,
    default: '',
  },
  graduationYear: {
    type: Number,
    required: true,
  },
  scoreOrGpa: {
    type: String,
    trim: true,
    default: '',
  },
});

// Sub-schema for AI Skill / Keyword Suggestions
const skillSuggestionSchema = new mongoose.Schema({
  skill: {
    type: String,
    required: true,
    trim: true,
  },
  priority: {
    type: String,
    enum: ['High', 'Medium', 'Low'],
    default: 'Medium',
  },
  reason: {
    type: String,
    trim: true,
    default: '',
  },
  suggestedLearningFocus: {
    type: String,
    trim: true,
    default: '',
  },
});

const resumeSchema = new mongoose.Schema(
  {
    // Ownership & Metadata
    candidateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate',
      required: [true, 'Candidate reference is required'],
    },
    title: {
      type: String,
      required: [true, 'Resume title is required'],
      trim: true,
      default: 'My ATS Resume',
    },
    targetRole: {
      type: String,
      trim: true,
      default: '',
    },
    templateName: {
      type: String,
      enum: ['Classic ATS Single-Column', 'Modern Minimal ATS', 'Technical Clean ATS'],
      default: 'Classic ATS Single-Column',
    },

    // Structured Resume Sections (Clean, single-column friendly for ATS parsers)
    header: {
      fullName: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true },
      phoneNumber: { type: String, trim: true, default: '' },
      location: { type: String, trim: true, default: '' },
      linkedinUrl: { type: String, trim: true, default: '' },
      githubUrl: { type: String, trim: true, default: '' },
      portfolioUrl: { type: String, trim: true, default: '' },
    },
    summary: {
      type: String,
      trim: true,
      default: '',
    },
    skills: [
      {
        type: String,
        trim: true,
      },
    ],
    experience: [resumeExperienceSchema],
    projects: [resumeProjectSchema],
    education: [resumeEducationSchema],
    certifications: [
      {
        type: String,
        trim: true,
      },
    ],

    // AI ATS Optimization & Export
    exportedPdfUrl: {
      type: String,
      trim: true,
      default: '',
    },
    atsReadinessScore: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    skillSuggestions: [skillSuggestionSchema],
  },
  {
    timestamps: true,
  }
);

const Resume = mongoose.model('Resume', resumeSchema);

export default Resume;
