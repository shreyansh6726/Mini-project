import mongoose from 'mongoose';

// Sub-schema (like a C struct) for each AI Interview Question & Answer
const questionResponseSchema = new mongoose.Schema({
  questionText: {
    type: String,
    required: true,
    trim: true,
  },
  category: {
    type: String,
    enum: ['Technical', 'Project Deep-Dive', 'System Design', 'Behavioral', 'General'],
    default: 'Technical',
  },
  candidateAnswer: {
    type: String,
    default: '',
    trim: true,
  },
  score: {
    type: Number,
    min: 0,
    max: 10,
    default: null,
  },
  feedback: {
    type: String,
    default: '',
    trim: true,
  },
  answeredAt: {
    type: Date,
    default: null,
  },
});

const interviewSchema = new mongoose.Schema(
  {
    // Links & Session Info
    applicationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Application',
      required: [true, 'Application reference is required'],
      unique: true, // One AI screening interview per application
    },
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
    status: {
      type: String,
      enum: ['Pending', 'In Progress', 'Completed', 'Expired'],
      default: 'Pending',
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },

    // Questions & Answers (Array of structs)
    questions: [questionResponseSchema],

    // Overall AI Evaluation (For the Hiring Person)
    evaluation: {
      overallScore: {
        type: Number,
        min: 0,
        max: 100,
        default: null,
      },
      strengths: [
        {
          type: String,
          trim: true,
        },
      ],
      areasToImprove: [
        {
          type: String,
          trim: true,
        },
      ],
      recommendation: {
        type: String,
        enum: ['Strong Hire', 'Move to Next Round', 'Review Manually', 'Not Recommended', 'Pending'],
        default: 'Pending',
      },
      executiveSummary: {
        type: String,
        trim: true,
        default: '',
      },
    },
  },
  {
    timestamps: true,
  }
);

const Interview = mongoose.model('Interview', interviewSchema);

export default Interview;
