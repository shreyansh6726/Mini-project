import bcrypt from 'bcryptjs';
import Candidate from '../models/candidate.js';
import Recruiter from '../models/recruiter.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '../utils/tokenUtils.js';
import { getMissingJwtSecrets } from '../utils/authConfig.js';

const VALID_ROLES = ['candidate', 'recruiter'];

const sendAuthConfigurationError = (res) => {
  const missing = getMissingJwtSecrets();
  if (missing.length === 0) return false;

  res.status(503).json({
    success: false,
    message: `Authentication is unavailable. Configure ${missing.join(' and ')} in backend/.env and restart the API.`,
  });
  return true;
};

const findAccountByEmail = async (email, role, includePassword = false) => {
  const normalizedEmail = email.toLowerCase().trim();

  if (role === 'candidate') {
    const query = Candidate.findOne({ email: normalizedEmail });
    return includePassword ? query.select('+password') : query.select('-password');
  }

  if (role === 'recruiter') {
    const query = Recruiter.findOne({ email: normalizedEmail });
    return includePassword ? query.select('+password') : query.select('-password');
  }

  return null;
};

const emailExistsAnywhere = async (email) => {
  const normalizedEmail = email.toLowerCase().trim();
  const [candidate, recruiter] = await Promise.all([
    Candidate.exists({ email: normalizedEmail }),
    Recruiter.exists({ email: normalizedEmail }),
  ]);
  return Boolean(candidate || recruiter);
};

// POST /api/auth/register
export const register = async (req, res) => {
  try {
    if (sendAuthConfigurationError(res)) return;

    const { fullName, email, password, role, phoneNumber, designation, company } = req.body;

    if (!fullName || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'fullName, email, password, and role are required.',
      });
    }

    if (!VALID_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'role must be either "candidate" or "recruiter".',
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long.',
      });
    }

    if (role === 'recruiter' && (!company || !company.name?.trim())) {
      return res.status(400).json({
        success: false,
        message: 'company.name is required when registering as a recruiter.',
      });
    }

    const alreadyExists = await emailExistsAnywhere(email);
    if (alreadyExists) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Sign in instead.',
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    let createdAccount;

    if (role === 'candidate') {
      createdAccount = await Candidate.create({
        fullName: fullName.trim(),
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        phoneNumber: phoneNumber?.trim() || '',
      });
    } else {
      createdAccount = await Recruiter.create({
        fullName: fullName.trim(),
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        phoneNumber: phoneNumber?.trim() || '',
        designation: designation?.trim() || 'Recruiter',
        company: {
          name: company.name.trim(),
          logoUrl: company.logoUrl?.trim() || '',
          website: company.website?.trim() || '',
          industry: company.industry?.trim() || '',
          size: company.size || '',
          headquarters: company.headquarters || {},
          about: company.about?.trim() || '',
        },
      });
    }

    const payload = { id: createdAccount._id, role };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    const safeUser = createdAccount.toObject();
    delete safeUser.password;

    return res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      data: {
        role,
        user: safeUser,
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists. Sign in instead.',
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
      message: 'Failed to register account.',
    });
  }
};

// POST /api/auth/login
export const login = async (req, res) => {
  try {
    if (sendAuthConfigurationError(res)) return;

    const { email, password, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    let account = null;
    let resolvedRole = role;

    if (role) {
      if (!VALID_ROLES.includes(role)) {
        return res.status(400).json({
          success: false,
          message: 'role must be either "candidate" or "recruiter".',
        });
      }
      account = await findAccountByEmail(email, role, true);
    } else {
      const normalizedEmail = email.toLowerCase().trim();
      const candidate = await Candidate.findOne({ email: normalizedEmail }).select('+password');
      if (candidate) {
        account = candidate;
        resolvedRole = 'candidate';
      } else {
        const recruiter = await Recruiter.findOne({ email: normalizedEmail }).select('+password');
        if (recruiter) {
          account = recruiter;
          resolvedRole = 'recruiter';
        }
      }
    }

    if (!account || !account.password) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, account.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const payload = { id: account._id, role: resolvedRole };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    const safeUser = account.toObject();
    delete safeUser.password;

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully.',
      data: {
        role: resolvedRole,
        user: safeUser,
        accessToken,
        refreshToken,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Failed to log in.',
    });
  }
};

// POST /api/auth/refresh
export const refreshAccessToken = async (req, res) => {
  try {
    if (sendAuthConfigurationError(res)) return;

    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({
        success: false,
        message: 'Refresh token is required.',
      });
    }

    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded?.id || !decoded?.role || !VALID_ROLES.includes(decoded.role)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token payload.',
      });
    }

    const account =
      decoded.role === 'candidate'
        ? await Candidate.findById(decoded.id).select('_id')
        : await Recruiter.findById(decoded.id).select('_id');

    if (!account) {
      return res.status(401).json({
        success: false,
        message: 'Account no longer exists.',
      });
    }

    const payload = { id: account._id, role: decoded.role };
    const newAccessToken = generateAccessToken(payload);

    return res.status(200).json({
      success: true,
      message: 'Access token refreshed.',
      data: {
        accessToken: newAccessToken,
      },
    });
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired refresh token.',
    });
  }
};

// GET /api/auth/me
export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      role: req.userRole,
      user: req.user,
    },
  });
};

// POST /api/auth/logout
export const logout = async (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully. Clear tokens on the client.',
  });
};
