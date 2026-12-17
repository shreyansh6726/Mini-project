import Candidate from '../models/candidate.js';
import Recruiter from '../models/recruiter.js';

const removableProfileFields = {
  phoneNumber: 'phoneNumber',
  profilePictureUrl: 'profilePictureUrl',
  headline: 'headline',
  about: 'about',
  locationCity: 'location.city',
  locationCountry: 'location.country',
  skills: 'skills',
  experience: 'experience',
  education: 'education',
  projects: 'projects',
  github: 'socialLinks.github',
  linkedin: 'socialLinks.linkedin',
  portfolio: 'socialLinks.portfolio',
};

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

const sendProfile = (res, candidate, message) => {
  const user = candidate.toObject();
  delete user.password;
  return res.status(200).json({
    success: true,
    ...(message ? { message } : {}),
    data: { user },
  });
};

const validateString = (value, label, required = false) => {
  if (typeof value !== 'string' || (required && !value.trim())) {
    return `${label} must be ${required ? 'a non-empty ' : 'a '}string.`;
  }
  return '';
};

const validateObjectArray = (value, label, requiredStringFields) => {
  if (!Array.isArray(value)) return `${label} must be an array.`;
  for (const [index, item] of value.entries()) {
    if (!isPlainObject(item)) return `${label}[${index}] must be an object.`;
    for (const field of requiredStringFields) {
      if (typeof item[field] !== 'string' || !item[field].trim()) {
        return `${label}[${index}].${field} is required.`;
      }
    }
  }
  return '';
};

export const getCandidateProfile = async (req, res) => sendProfile(res, req.user);

export const updateCandidateProfile = async (req, res) => {
  if (!isPlainObject(req.body)) {
    return res.status(400).json({ success: false, message: 'A profile object is required.' });
  }

  const { fullName, email, phoneNumber, profilePictureUrl, headline, about, location, skills, experience, education, projects, socialLinks } = req.body;

  if (fullName !== undefined) {
    const error = validateString(fullName, 'Full name', true);
    if (error) return res.status(400).json({ success: false, message: error });
    req.user.fullName = fullName.trim();
  }

  if (email !== undefined) {
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    let existingCandidate;
    let existingRecruiter;
    try {
      [existingCandidate, existingRecruiter] = await Promise.all([
        Candidate.exists({ email: normalizedEmail, _id: { $ne: req.user._id } }),
        Recruiter.exists({ email: normalizedEmail }),
      ]);
    } catch {
      return res.status(500).json({ success: false, message: 'Failed to verify email availability.' });
    }
    if (existingCandidate || existingRecruiter) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }
    req.user.email = normalizedEmail;
  }

  for (const [field, value] of Object.entries({ phoneNumber, profilePictureUrl, headline, about })) {
    if (value !== undefined) {
      const error = validateString(value, field);
      if (error) return res.status(400).json({ success: false, message: error });
      req.user[field] = value.trim();
    }
  }

  if (location !== undefined) {
    if (!isPlainObject(location)) {
      return res.status(400).json({ success: false, message: 'Location must be an object.' });
    }
    for (const field of ['city', 'country']) {
      if (location[field] === undefined) continue;
      const error = validateString(location[field], `location.${field}`);
      if (error) return res.status(400).json({ success: false, message: error });
      req.user.set(`location.${field}`, location[field].trim());
    }
    if (location.openToRemote !== undefined) {
      if (typeof location.openToRemote !== 'boolean') {
        return res.status(400).json({ success: false, message: 'location.openToRemote must be a boolean.' });
      }
      req.user.set('location.openToRemote', location.openToRemote);
    }
  }

  if (skills !== undefined) {
    if (!Array.isArray(skills) || skills.some((skill) => typeof skill !== 'string')) {
      return res.status(400).json({ success: false, message: 'Skills must be an array of strings.' });
    }
    req.user.skills = [...new Set(skills.map((skill) => skill.trim()).filter(Boolean))];
  }

  const collections = [
    { field: 'experience', value: experience, required: ['roleName', 'companyName', 'fromDate'] },
    { field: 'education', value: education, required: ['institutionName', 'degree'] },
    { field: 'projects', value: projects, required: ['title'] },
  ];
  for (const collection of collections) {
    if (collection.value === undefined) continue;
    const error = validateObjectArray(collection.value, collection.field, collection.required);
    if (error) return res.status(400).json({ success: false, message: error });
    if (collection.field === 'education' && collection.value.some((item) => {
      const year = item.graduationYear;
      return (typeof year !== 'number' && typeof year !== 'string')
        || !String(year).trim()
        || !Number.isInteger(Number(year));
    })) {
      return res.status(400).json({ success: false, message: 'Each education entry requires a valid graduation year.' });
    }
    if (collection.field === 'projects' && collection.value.some((item) => item.techUsed !== undefined && (!Array.isArray(item.techUsed) || item.techUsed.some((skill) => typeof skill !== 'string')))) {
      return res.status(400).json({ success: false, message: 'Project techUsed values must be arrays of strings.' });
    }
    req.user[collection.field] = collection.value;
  }

  if (socialLinks !== undefined) {
    if (!isPlainObject(socialLinks)) {
      return res.status(400).json({ success: false, message: 'Social links must be an object.' });
    }
    for (const field of ['github', 'linkedin', 'portfolio']) {
      if (socialLinks[field] === undefined) continue;
      const error = validateString(socialLinks[field], `socialLinks.${field}`);
      if (error) return res.status(400).json({ success: false, message: error });
      req.user.set(`socialLinks.${field}`, socialLinks[field].trim());
    }
  }

  try {
    await req.user.save();
    return sendProfile(res, req.user, 'Candidate profile updated successfully.');
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }
    if (error.name === 'ValidationError' || error.name === 'CastError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Failed to update candidate profile.' });
  }
};

export const deleteCandidateProfileField = async (req, res) => {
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
