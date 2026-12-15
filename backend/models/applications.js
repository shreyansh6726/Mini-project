import mongoose from 'mongoose';

const applicationSchema = new mongoose.Schema(
  {
    // Links & Submitted Resume
    jobId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Job',
      required: [true, 'Job reference is required'],
    },
    candidateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate',
      required: [true, 'Candidate reference is required'],
    },
    resume: {
      sourceType: {
        type: String,
        enum: ['uploaded', 'ats-builder'],
        required: true,
      },
      resumeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Resume',
        default: null, // Used when sourceType is 'ats-builder'
      },
      fileUrl: {
        type: String,
        default: '',
        trim: true,
      },
      fileName: {
        type: String,
        default: '',
        trim: true,
      },
      extractedText: {
        type: String,
        default: '',
        select: false, // Keeps standard queries lightweight
      },
    },
    coverNote: {
      type: String,
      trim: true,
      maxlength: 1500,
      default: '',
    },

    // AI ATS Resume Screening Results
    atsScreening: {
      isScreened: {
        type: Boolean,
        default: false,
      },
      matchScore: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },
      matchedSkills: [
        {
          type: String,
          trim: true,
        },
      ],
      missingSkills: [
        {
          type: String,
          trim: true,
        },
      ],
      summary: {
        type: String,
        trim: true,
        default: '',
      },
      screenedAt: {
        type: Date,
        default: null,
      },
    },

    // Hiring Pipeline & Interview Link
    status: {
      type: String,
      enum: [
        'Applied',
        'ATS Screened',
        'AI Interview Pending',
        'AI Interview Completed',
        'Shortlisted',
        'Rejected',
        'Hired',
      ],
      default: 'Applied',
    },
    interviewId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Interview',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent a candidate from submitting duplicate applications for the same job
applicationSchema.index({ jobId: 1, candidateId: 1 }, { unique: true });

const Application = mongoose.model('Application', applicationSchema);

export default Application;
