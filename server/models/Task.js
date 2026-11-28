const mongoose = require('mongoose');

const taskSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 120 },
    type: { type: String, enum: ['study', 'assignment', 'exam', 'other'], default: 'study' },
    subject: { type: String, trim: true, maxlength: 80 },
    dueDate: { type: Date, required: [true, 'Due date is required'] },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    done: { type: Boolean, default: false },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

module.exports = mongoose.model('Task', taskSchema);