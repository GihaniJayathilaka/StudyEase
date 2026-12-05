const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Checks the "Authorization: Bearer <token>" header and puts the user id on req.userId.
// Also rejects tokens for deleted accounts and tokens issued before the last password change.
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Please log in to continue.' });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
  }

  const user = await User.findById(payload.id).select('passwordChangedAt').lean();
  if (!user) return res.status(401).json({ message: 'Your account could not be found. Please log in again.' });
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime()) {
    return res.status(401).json({ message: 'Your password was changed. Please log in again.' });
  }

  req.userId = payload.id;
  next();
}

module.exports = requireAuth;
