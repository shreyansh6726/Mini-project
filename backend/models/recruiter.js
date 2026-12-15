import mongoose from 'mongoose';

const recruiterSchema = new mongoose.Schema(
  {
    // Basic Account Info
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Work email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false, // Hides password by default when querying recruiter data
    },
    profilePictureUrl: {
      type: String,
      default: '',
      trim: true,
    },
    phoneNumber: {
      type: String,
      trim: true,
    },

    // Professional & Company Profile
    designation: {
      type: String,
      trim: true,
      default: 'Recruiter',
    },
    company: {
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
      website: {
        type: String,
        default: '',
        trim: true, // Optional field
      },
      industry: {
        type: String,
        trim: true,
      },
      size: {
        type: String,
        enum: ['1-10', '11-50', '51-200', '201-500', '500+', ''],
        default: '',
      },
      headquarters: {
        city: { type: String, trim: true },
        country: { type: String, trim: true },
      },
      about: {
        type: String,
        trim: true,
        maxlength: 2000,
      },
    },
    linkedinUrl: {
      type: String,
      default: '',
      trim: true,
    },

    // Hiring & AI Activity Tracking
    postedJobs: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Job', // References Job documents posted by this recruiter
      },
    ],
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
  }
);

const Recruiter = mongoose.model('Recruiter', recruiterSchema);

export default Recruiter;
