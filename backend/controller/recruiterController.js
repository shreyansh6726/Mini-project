import Candidate from '../models/candidate.js';
import Recruiter from '../models/recruiter.js';

const removableProfileFields = {
  profilePictureUrl: 'profilePictureUrl',
  phoneNumber: 'phoneNumber',
  designation: 'designation',
  linkedinUrl: 'linkedinUrl',
  companyLogoUrl: 'company.logoUrl',
  companyWebsite: 'company.website',
  companyIndustry: 'company.industry',
  companySize: 'company.size',
  companyHeadquartersCity: 'company.headquarters.city',
  companyHeadquartersCountry: 'company.headquarters.country',
  companyAbout: 'company.about',
};

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const sendProfile = (res, recruiter, message) => {
  const user = recruiter.toObject();
  delete user.password;
  return res.status(200).json({
    success: true,
    ...(message ? { message } : {}),
    data: { user },
  });
};

export const getRecruiterProfile = async (req, res) => sendProfile(res, req.user);

export const updateRecruiterProfile = async (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ success: false, message: 'A profile object is required.' });
  }

  const { fullName, email, phoneNumber, profilePictureUrl, designation, linkedinUrl, company } = req.body;

  if (fullName !== undefined) {
    if (typeof fullName !== 'string' || !fullName.trim()) {
      return res.status(400).json({ success: false, message: 'Full name cannot be empty.' });
    }
    req.user.fullName = fullName.trim();
  }

  if (email !== undefined) {
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    let candidate;
    let recruiter;
    try {
      [candidate, recruiter] = await Promise.all([
        Candidate.exists({ email: normalizedEmail }),
        Recruiter.exists({ email: normalizedEmail, _id: { $ne: req.user._id } }),
      ]);
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to verify email availability.' });
    }
    if (candidate || recruiter) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }
    req.user.email = normalizedEmail;
  }

  for (const [field, value] of Object.entries({ phoneNumber, profilePictureUrl, designation, linkedinUrl })) {
    if (value !== undefined) {
      if (typeof value !== 'string') {
        return res.status(400).json({ success: false, message: `${field} must be a string.` });
      }
      req.user[field] = value.trim();
    }
  }

  if (company !== undefined) {
    if (!isPlainObject(company)) {
      return res.status(400).json({ success: false, message: 'Company profile must be an object.' });
    }

    const companyFields = ['name', 'logoUrl', 'website', 'industry', 'size', 'about'];
    for (const field of companyFields) {
      if (company[field] === undefined) continue;
      if (typeof company[field] !== 'string') {
        return res.status(400).json({ success: false, message: `company.${field} must be a string.` });
      }
      if (field === 'name' && !company[field].trim()) {
        return res.status(400).json({ success: false, message: 'Company name cannot be empty.' });
      }
      req.user.set(`company.${field}`, company[field].trim());
    }

    if (company.headquarters !== undefined) {
      if (!isPlainObject(company.headquarters)) {
        return res.status(400).json({ success: false, message: 'Company headquarters must be an object.' });
      }
      for (const field of ['city', 'country']) {
        const value = company.headquarters[field];
        if (value === undefined) continue;
        if (typeof value !== 'string') {
          return res.status(400).json({ success: false, message: `company.headquarters.${field} must be a string.` });
        }
        req.user.set(`company.headquarters.${field}`, value.trim());
      }
    }
  }

  try {
    await req.user.save();
    return sendProfile(res, req.user, 'Recruiter profile updated successfully.');
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Failed to update recruiter profile.' });
  }
};

export const deleteRecruiterProfileField = async (req, res) => {
  const path = removableProfileFields[req.params.field];
  if (!path) {
    return res.status(400).json({ success: false, message: 'This profile field cannot be removed.' });
  }

  req.user.set(path, undefined);

  try {
    await req.user.save();
    return sendProfile(res, req.user, 'Profile information removed successfully.');
  } catch (error) {
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Failed to remove profile information.' });
  }
};
