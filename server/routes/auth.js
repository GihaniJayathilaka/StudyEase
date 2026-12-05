const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const requireAuth = require('../middleware/auth');
const { HttpError } = require('../middleware/error');
const { sendPasswordResetEmail } = require('../services/mailer');

// Logins are short-lived (default 35 minutes) and are renewed by /refresh while the student is active,
// so an unused session ends on the server too. 35 = the 30-minute inactivity limit + a 5-minute buffer.
const signToken = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '35m' });

function checkNewPassword(password) {
  if (!password) throw new HttpError(400, 'Please enter a password.');
  if (String(password).length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) throw new HttpError(400, 'Password must contain letters and numbers.');
}

// Base URL for links in emails. Set APP_URL in production so a forged Host header
// can't make us email a reset link that points to someone else's site.
function appUrl(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, '');
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return `${req.protocol}://${req.get('host')}`;
}

router.post('/register', async (req, res) => {
  const { name, email, password, university } = req.body || {};
  if (!name || !email || !password) throw new HttpError(400, 'Name, email and password are required.');
  checkNewPassword(password);

  const user = await User.create({ name, email, password, university });
  res.status(201).json({ token: signToken(user), user });
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) throw new HttpError(400, 'Email and password are required.');

  const user = await User.findOne({ email: String(email).toLowerCase().trim() }).select('+password');
  // Same message for both cases, so attackers cannot find out which emails are registered.
  if (!user || !(await user.checkPassword(password))) throw new HttpError(401, 'Incorrect email or password.');
  res.json({ token: signToken(user), user });
});

// ---------- Forgot password ----------

const RESET_SENT_MESSAGE = 'If an account exists for that email, we have sent a link to reset the password. Please check your inbox and spam folder.';

router.post('/forgot-password', async (req, res) => {
  const email = String(req.body?.email || '').toLowerCase().trim();
  if (!email) throw new HttpError(400, 'Please enter your email address.');

  const user = await User.findOne({ email });
  // Always give the same answer, so this can't be used to check which emails are registered.
  if (!user) return res.json({ message: RESET_SENT_MESSAGE });

  const token = user.createResetToken();
  await user.save({ validateBeforeSave: false });

  try {
    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      link: `${appUrl(req)}/reset-password?token=${token}`,
      minutes: User.RESET_TOKEN_MINUTES,
    });
  } catch (err) {
    console.error('Password reset email failed:', err.message);
    user.resetTokenHash = undefined;
    user.resetTokenExpires = undefined;
    await user.save({ validateBeforeSave: false });
    throw new HttpError(502, "We couldn't send the reset email right now. Please try again in a few minutes.");
  }

  res.json({ message: RESET_SENT_MESSAGE });
});

router.post('/reset-password', async (req, res) => {
  const { token, password } = req.body || {};
  if (!token || !/^[a-f0-9]{64}$/i.test(String(token))) throw new HttpError(400, 'This reset link is not valid. Please request a new one.');
  checkNewPassword(password);

  const user = await User.findByResetToken(token);
  if (!user) throw new HttpError(400, 'This reset link has expired or was already used. Please request a new one.');

  user.password = password;
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  await user.save();

  res.json({ message: 'Your password has been reset. You can now log in with your new password.' });
});

// ---------- Keep an active session going ----------

// Called by the browser every few minutes while the student is using StudyEase.
// Needs a valid (not yet expired) login and returns a fresh one.
router.post('/refresh', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(401, 'Your account could not be found. Please log in again.');
  res.json({ token: signToken(user), user });
});

// ---------- Profile ----------

router.get('/me', requireAuth, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) throw new HttpError(404, 'User not found');
  res.json({ user });
});

// Update name, email and university. Changing the email needs the current password.
router.put('/me', requireAuth, async (req, res) => {
  const { name, email, university, currentPassword } = req.body || {};
  const user = await User.findById(req.userId).select('+password');
  if (!user) throw new HttpError(404, 'User not found');

  if (name !== undefined) {
    if (!String(name).trim()) throw new HttpError(400, 'Please enter your name.');
    user.name = String(name).trim();
  }
  if (university !== undefined) user.university = String(university).trim();

  if (email !== undefined) {
    const newEmail = String(email).toLowerCase().trim();
    if (!newEmail) throw new HttpError(400, 'Please enter your email address.');
    if (newEmail !== user.email) {
      if (!currentPassword || !(await user.checkPassword(currentPassword))) {
        throw new HttpError(400, 'Please enter your current password correctly to change your email.');
      }
      user.email = newEmail;
    }
  }

  await user.save();
  res.json({ user, message: 'Your profile has been updated.' });
});

// Change password while logged in. Returns a fresh token because older ones stop working.
router.put('/me/password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword) throw new HttpError(400, 'Please enter your current password.');
  checkNewPassword(newPassword);

  const user = await User.findById(req.userId).select('+password');
  if (!user) throw new HttpError(404, 'User not found');
  if (!(await user.checkPassword(currentPassword))) throw new HttpError(400, 'Your current password is incorrect.');
  if (await user.checkPassword(newPassword)) throw new HttpError(400, 'Your new password must be different from the current one.');

  user.password = newPassword;
  await user.save();
  res.json({ token: signToken(user), user, message: 'Your password has been changed.' });
});

// Permanently delete the account and everything stored for it.
router.delete('/me', requireAuth, async (req, res) => {
  const { password } = req.body || {};
  const user = await User.findById(req.userId).select('+password');
  if (!user) throw new HttpError(404, 'User not found');
  if (!password || !(await user.checkPassword(password))) throw new HttpError(400, 'Your password is incorrect.');

  const models = ['ChatMessage', 'DailyPlan', 'Journal', 'Mood', 'StressLog', 'Task'].map((m) => require(`../models/${m}`));
  await Promise.all(models.map((Model) => Model.deleteMany({ user: user._id })));
  await user.deleteOne();
  res.json({ message: 'Your account and all your data have been deleted.' });
});

module.exports = router;
