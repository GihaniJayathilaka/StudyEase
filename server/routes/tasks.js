const router = require('express').Router();
const Task = require('../models/Task');
const requireAuth = require('../middleware/auth');
const { HttpError } = require('../middleware/error');
const { daysFromNow } = require('../utils/dates');

const EDITABLE = ['title', 'type', 'subject', 'dueDate', 'priority', 'done'];
const pick = (body) => Object.fromEntries(EDITABLE.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));

router.use(requireAuth);

router.get('/', async (req, res) => {
  const filter = { user: req.userId };
  if (req.query.status === 'open') filter.done = false;
  if (req.query.status === 'done') filter.done = true;
  const tasks = await Task.find(filter).sort({ done: 1, dueDate: 1 });
  res.json({ tasks });
});

// Academic Reminders: overdue tasks and anything due in the next 3 days.
router.get('/reminders', async (req, res) => {
  const tasks = await Task.find({ user: req.userId, done: false, dueDate: { $lte: daysFromNow(3) } }).sort({ dueDate: 1 });
  const now = Date.now();
  const reminders = tasks.map((t) => {
    const hours = Math.round((t.dueDate - now) / 3600000);
    const when = hours < 0 ? 'overdue' : hours < 24 ? 'due within 24 hours' : `due in ${Math.ceil(hours / 24)} days`;
    return { ...t.toJSON(), when, overdue: hours < 0 };
  });
  res.json({ reminders });
});

router.post('/', async (req, res) => {
  const task = await Task.create({ ...pick(req.body || {}), user: req.userId });
  res.status(201).json({ task });
});

router.put('/:id', async (req, res) => {
  const task = await Task.findOneAndUpdate({ _id: req.params.id, user: req.userId }, pick(req.body || {}), {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!task) throw new HttpError(404, 'Task not found');
  res.json({ task });
});

router.delete('/:id', async (req, res) => {
  const deleted = await Task.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!deleted) throw new HttpError(404, 'Task not found');
  res.json({ message: 'Deleted' });
});

module.exports = router;