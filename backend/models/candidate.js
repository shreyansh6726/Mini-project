import mongoose from 'mongoose';

// Equivalent to a C 'struct' for Work Experience
const experienceSchema = new mongoose.Schema({
  roleName: {
    type: String,
    required: true,
    trim: true,
  },
  companyName: {
    type: String,
    required: true,
    trim: true,
  },
  fromDate: {
    type: Date,
    required: true,
  },
  toDate: {
    type: Date,
    default: null, // null if currently working here
  },
  isCurrentlyWorking: {
    type: Boolean,
    default: false,
  },
  description: {
    type: String,
    trim: true,
  },
});

// Equivalent to a C 'struct' for Education
const educationSchema = new mongoose.Schema({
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
  },
  graduationYear: {
    type: Number,
    required: true,
  },
});

// Equivalent to a C 'struct' for Projects & Certifications
const projectSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  link: {
    type: String, // Live demo or GitHub repo link
    trim: true,
  },
  techUsed: [
    {
      type: String,
      trim: true,
    },
  ],
  description: {
    type: String,
    trim: true,
  },
});

// Equivalent to a C 'struct' for Uploaded Resumes
const uploadedResumeSchema = new mongoose.Schema({
  fileName: {
    type: String,
    required: true,
  },
  fileUrl: {
    type: String,
    required: true,
  },
  uploadedAt: {
    type: Date,
    default: Date.now,
  },
});

// Main Candidate Schema
const candidateSchema = new mongoose.Schema(
  {
    // Basic Account Info
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false, // Hides password by default when querying user data
    },
    profilePictureUrl: {
      type: String,
      default: '',
    },
    phoneNumber: {
      type: String,
      trim: true,
    },
    location: {
      city: { type: String, trim: true },
      country: { type: String, trim: true },
      openToRemote: { type: Boolean, default: true },
    },

    // Professional Profile (LinkedIn-style)
    headline: {
      type: String,
      trim: true,
      maxlength: 120,
    },
    about: {
      type: String,
      trim: true,
      maxlength: 2000,
    },
    skills: [
      {
        type: String,
        trim: true,
      },
    ],

    // Arrays of "structs" (Sub-schemas)
    experience: [experienceSchema],
    education: [educationSchema],
    projects: [projectSchema],

    socialLinks: {
      github: { type: String, trim: true, default: '' },
      linkedin: { type: String, trim: true, default: '' },
      portfolio: { type: String, trim: true, default: '' },
    },

    // Resume & AI Tracking
    uploadedResumes: [uploadedResumeSchema],
    atsBuiltResumes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Resume', // References the Resume model created by your AI ATS Resume Builder
      },
    ],
    savedJobs: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Job', // References saved Job IDs
      },
    ],
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
  }
);

const Candidate = mongoose.model('Candidate', candidateSchema);

export default Candidate;
