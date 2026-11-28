const mongoose = require('mongoose');
const { encrypt, decrypt } = require('../utils/crypto');

const chatMessageSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    text: { type: String, required: true, set: encrypt, get: decrypt },
    crisis: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { getters: true, versionKey: false } }
);

module.exports = mongoose.model('ChatMessage', chatMessageSchema);