const { Router } = require('express');
const Notification = require('../models/Notification');
const auth = require('../middleware/auth');
const wrap = require('../middleware/asyncHandler');
const { isObjectId, httpError } = require('../utils/validate');

const router = Router();
router.use(auth());

const mine = (req) => ({ recipient: req.user.sub, recipientRole: req.user.role });

router.get('/', wrap(async (req, res) => {
  const [notifications, unread] = await Promise.all([
    Notification.find(mine(req)).sort('-createdAt').limit(30).lean(),
    Notification.countDocuments({ ...mine(req), read: false })
  ]);
  res.json({ notifications, unread });
}));

router.patch('/read-all', wrap(async (req, res) => {
  await Notification.updateMany({ ...mine(req), read: false }, { read: true });
  res.json({ ok: true });
}));

router.patch('/:id/read', wrap(async (req, res) => {
  if (!isObjectId(req.params.id)) throw httpError(400, 'Invalid notification reference.');
  await Notification.updateOne({ _id: req.params.id, ...mine(req) }, { read: true });
  res.json({ ok: true });
}));

module.exports = router;
