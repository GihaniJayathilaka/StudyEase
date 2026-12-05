const crypto = require('crypto');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const RESET_TOKEN_MINUTES = 30;
const hashToken = (token) => crypto.createHash('sha256').update(String(token)).digest('hex');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 60 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    password: { type: String, required: true, minlength: 8, select: false },
    university: { type: String, trim: true, maxlength: 100 },
    // Logins (JWTs) issued before this time are rejected, so changing the password logs out other devices.
    passwordChangedAt: { type: Date },
    // Forgot password: only a hash of the emailed token is stored, never the token itself.
    resetTokenHash: { type: String, select: false, index: true },
    resetTokenExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

// Hash the password whenever it is set or changed.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
  // Skip for brand-new accounts; their first token is issued right after this.
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
});

userSchema.methods.checkPassword = function (plain) {
  return bcrypt.compare(String(plain), this.password);
};

// Creates a one-time reset token. Returns the plain token (to email); stores only its hash.
userSchema.methods.createResetToken = function () {
  const token = crypto.randomBytes(32).toString('hex');
  this.resetTokenHash = hashToken(token);
  this.resetTokenExpires = new Date(Date.now() + RESET_TOKEN_MINUTES * 60 * 1000);
  return token;
};

userSchema.statics.findByResetToken = function (token) {
  return this.findOne({ resetTokenHash: hashToken(token), resetTokenExpires: { $gt: new Date() } })
    .select('+password +resetTokenHash +resetTokenExpires');
};

userSchema.statics.RESET_TOKEN_MINUTES = RESET_TOKEN_MINUTES;

userSchema.methods.toJSON = function () {
  return {
    id: this._id,
    name: this.name,
    email: this.email,
    university: this.university,
    createdAt: this.createdAt,
    passwordChangedAt: this.passwordChangedAt,
  };
};

module.exports = mongoose.model('User', userSchema);