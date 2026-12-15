const { Router } = require('express');
const Message = require('../models/Message');
const wrap = require('../middleware/asyncHandler');
const { EMAIL_RE, clean, httpError } = require('../utils/validate');

const router = Router();

router.post('/', wrap(async (req, res) => {
  const body = req.body || {};
  const name = clean(body.name, 80);
  const email = clean(body.email, 120).toLowerCase();
  const topic = clean(body.topic, 40);
  const message = clean(body.message, 2000);

  if (!name || !email || !message) throw httpError(400, 'Please fill in your name, email and message.');
  if (!EMAIL_RE.test(email)) throw httpError(400, 'Please enter a valid email address.');
  if (message.length < 10) throw httpError(400, 'Please write a little more detail (at least 10 characters).');

  await Message.create({ name, email, topic: topic || undefined, message });
  res.status(201).json({ ok: true });
}));

module.exports = router;
