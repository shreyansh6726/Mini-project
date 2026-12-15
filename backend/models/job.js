import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema(
  {
    // Ownership & Company Context
    postedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Recruiter',
      required: [true, 'Recruiter reference is required'],
    },
    companySnapshot: {
      name: {
        type: String,
        required: [true, 'Company name is required'],
        trim: true,
      },
      logoUrl: {
        type: String,
        default: '',
        trim: true,
      },
      location: {
        type: String,
        trim: true,
        default: '',
      },
    },

    // Role & Job Details
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true,
    },
    description: {
      type: String,
      required: [true, 'Job description is required'],
      trim: true,
    },
    employmentType: {
      type: String,
      enum: ['Full-Time', 'Part-Time', 'Internship', 'Contract'],
      default: 'Full-Time',
    },
    workMode: {
      type: String,
      enum: ['Remote', 'Hybrid', 'On-Site'],
      default: 'Hybrid',
    },
    location: {
      city: { type: String, trim: true },
      country: { type: String, trim: true },
    },
    experienceLevel: {
      type: String,
      enum: ['Fresher / Entry Level', 'Mid Level', 'Senior', 'Lead'],
      default: 'Fresher / Entry Level',
    },
    salary: {
      min: { type: Number, default: null },
      max: { type: Number, default: null },
      currency: { type: String, trim: true, default: 'INR' },
      payPeriod: {
        type: String,
        enum: ['Yearly', 'Monthly', 'Hourly'],
        default: 'Yearly',
      },
      isDisclosed: { type: Boolean, default: true },
    },

    // Skills & AI Hiring Configuration
    requiredSkills: [
      {
        type: String,
        trim: true,
      },
    ],
    preferredSkills: [
      {
        type: String,
        trim: true,
      },
    ],
    aiConfig: {
      minAtsScoreThreshold: {
        type: Number,
        min: 0,
        max: 100,
        default: 65,
      },
      aiInterviewEnabled: {
        type: Boolean,
        default: false,
      },
      customInterviewNotes: {
        type: String,
        trim: true,
        default: '',
      },
    },

    // Status & Tracking
    status: {
      type: String,
      enum: ['Open', 'Paused', 'Closed'],
      default: 'Open',
    },
    applicationDeadline: {
      type: Date,
      default: null,
    },
    applicantsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  }
);

const Job = mongoose.model('Job', jobSchema);

export default Job;
