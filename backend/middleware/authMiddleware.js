import Candidate from '../models/candidate.js';
import Recruiter from '../models/recruiter.js';
import { verifyAccessToken } from '../utils/tokenUtils.js';

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized. Missing or malformed Bearer token.',
      });
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    if (!decoded?.id || !decoded?.role) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized. Invalid token payload.',
      });
    }

    let account = null;

    if (decoded.role === 'candidate') {
      account = await Candidate.findById(decoded.id).select('-password');
    } else if (decoded.role === 'recruiter') {
      account = await Recruiter.findById(decoded.id).select('-password');
    } else {
      return res.status(401).json({
        success: false,
        message: 'Not authorized. Unknown account role.',
      });
    }

    if (!account) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized. Account no longer exists.',
      });
    }

    req.user = account;
    req.userRole = decoded.role;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Access token has expired.',
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Not authorized. Invalid token.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Authentication check failed.',
    });
  }
};
