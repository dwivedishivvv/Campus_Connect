const { Router } = require('express');
const Institution = require('../models/Institution');
const Quote = require('../models/Quote');
const wrap = require('../middleware/asyncHandler');
const { acceptedCounts, isExpired } = require('../utils/slots');
const { PHASES, isObjectId, httpError } = require('../utils/validate');

const router = Router();
const ORDER = Object.fromEntries(PHASES.map((p, i) => [p, i]));
const PUBLIC_FIELDS = 'institutionName city eventName about website tiers createdAt';

const withSlots = (inst, counts) =>
  inst.tiers
    .filter((t) => !isExpired(t))
    .map((t) => {
      const slotsFilled = counts.get(`${inst._id}:${t.phase}`) || 0;
      return { ...t, slotsFilled, isFull: slotsFilled >= t.capacity };
    })
    .sort((a, b) => ORDER[a.phase] - ORDER[b.phase]);

/** Public list of colleges with open tiers (no contact details). */
router.get('/colleges', wrap(async (_req, res) => {
  const list = await Institution.find({ 'tiers.0': { $exists: true } }).select(PUBLIC_FIELDS).lean();
  const counts = await acceptedCounts(list.map((i) => i._id));
  const colleges = list
    .map((i) => ({ ...i, tiers: withSlots(i, counts) }))
    .filter((i) => i.tiers.length)
    .sort((a, b) => b.createdAt - a.createdAt);
  res.json({ colleges });
}));

/** Public profile for one college: event, open tiers and confirmed sponsors. */
router.get('/colleges/:id', wrap(async (req, res) => {
  if (!isObjectId(req.params.id)) throw httpError(404, 'College not found.');
  const inst = await Institution.findById(req.params.id).select(PUBLIC_FIELDS).lean();
  if (!inst) throw httpError(404, 'College not found.');

  const counts = await acceptedCounts([inst._id]);
  const accepted = await Quote.find({ institution: inst._id, status: 'accepted' })
    .populate('vendor', 'businessName industry')
    .sort('-updatedAt')
    .lean();

  res.json({
    college: { ...inst, tiers: withSlots(inst, counts) },
    sponsors: accepted
      .filter((q) => q.vendor)
      .map((q) => ({ name: q.vendor.businessName, industry: q.vendor.industry, tier: q.tierPhase }))
  });
}));

module.exports = router;
