const { Router } = require('express');
const Institution = require('../models/Institution');
const Quote = require('../models/Quote');
const auth = require('../middleware/auth');
const wrap = require('../middleware/asyncHandler');
const { makeAccountHandlers } = require('../utils/accounts');
const { acceptedCounts, isExpired } = require('../utils/slots');
const { notify } = require('../utils/notify');
const { PHASES, clean, toNumber, isObjectId, httpError } = require('../utils/validate');

const router = Router();
const account = makeAccountHandlers({
  Model: Institution,
  role: 'institution',
  nameField: 'institutionName',
  label: 'college',
  extraFields: ['city', 'eventName', 'website']
});

router.post('/signup', wrap(account.signup));
router.post('/signin', wrap(account.signin));
router.get('/me', auth('institution'), wrap(account.me));
router.patch('/me', auth('institution'), wrap(account.updateProfile));
router.post('/password', auth('institution'), wrap(account.changePassword));

const PHASE_ORDER = Object.fromEntries(PHASES.map((p, i) => [p, i]));

const tiersWithSlots = async (institution) => {
  const counts = await acceptedCounts([institution._id]);
  return institution.tiers
    .map((t) => {
      const tier = t.toObject ? t.toObject() : t;
      const slotsFilled = counts.get(`${institution._id}:${tier.phase}`) || 0;
      return { ...tier, slotsFilled, isFull: slotsFilled >= tier.capacity, isExpired: isExpired(tier) };
    })
    .sort((a, b) => PHASE_ORDER[a.phase] - PHASE_ORDER[b.phase]);
};

/** Create or update (replace) the tier for one phase. */
router.post('/tiers', auth('institution'), wrap(async (req, res) => {
  const body = req.body || {};
  const phase = clean(body.phase, 20).toLowerCase();
  const askingPrice = toNumber(body.askingPrice);
  const capacity = body.capacity === undefined || body.capacity === '' ? 1 : toNumber(body.capacity);
  const perks = clean(body.perks, 1000);
  let expiresAt;

  if (!PHASES.includes(phase)) throw httpError(400, 'Please choose a tier: Platinum, Gold or Silver.');
  if (askingPrice === null || askingPrice < 0) throw httpError(400, 'Please enter a valid asking price in rupees.');
  if (capacity === null || !Number.isInteger(capacity) || capacity < 1 || capacity > 1000) {
    throw httpError(400, 'Number of sponsor slots must be a whole number between 1 and 1000.');
  }
  if (body.expiresAt) {
    expiresAt = new Date(body.expiresAt);
    if (Number.isNaN(expiresAt.getTime())) throw httpError(400, 'Please enter a valid closing date.');
  }

  const institution = await Institution.findById(req.user.sub);
  if (!institution) throw httpError(404, 'Account not found.');

  const isUpdate = institution.tiers.some((t) => t.phase === phase);
  institution.tiers = institution.tiers.filter((t) => t.phase !== phase);
  institution.tiers.push({ phase, askingPrice, capacity, perks: perks || undefined, expiresAt });
  await institution.save();

  res.status(isUpdate ? 200 : 201).json({ updated: isUpdate, tiers: await tiersWithSlots(institution) });
}));

router.delete('/tiers/:phase', auth('institution'), wrap(async (req, res) => {
  const phase = clean(req.params.phase, 20).toLowerCase();
  const institution = await Institution.findById(req.user.sub);
  if (!institution) throw httpError(404, 'Account not found.');

  const before = institution.tiers.length;
  institution.tiers = institution.tiers.filter((t) => t.phase !== phase);
  if (institution.tiers.length === before) throw httpError(404, 'That tier does not exist.');
  await institution.save();

  res.json({ tiers: await tiersWithSlots(institution) });
}));

router.get('/tiers', auth('institution'), wrap(async (req, res) => {
  const institution = await Institution.findById(req.user.sub);
  if (!institution) throw httpError(404, 'Account not found.');
  res.json({ tiers: await tiersWithSlots(institution) });
}));

router.get('/quotes', auth('institution'), wrap(async (req, res) => {
  const quotes = await Quote.find({ institution: req.user.sub })
    .populate('vendor', 'businessName contactName email phone companyUrl industry')
    .sort('-createdAt');
  res.json({ quotes });
}));

router.patch('/quotes/:id/status', auth('institution'), wrap(async (req, res) => {
  const { id } = req.params;
  const status = clean((req.body || {}).status, 20);

  if (!isObjectId(id)) throw httpError(400, 'Invalid quote reference.');
  if (!['pending', 'accepted', 'rejected'].includes(status)) {
    throw httpError(400, 'Status must be pending, accepted or rejected.');
  }

  const quote = await Quote.findOne({ _id: id, institution: req.user.sub });
  if (!quote) throw httpError(404, 'Quote not found.');

  if (status === 'accepted' && quote.status !== 'accepted') {
    const institution = await Institution.findById(req.user.sub);
    const tier = institution?.tiers.find((t) => t.phase === quote.tierPhase);
    if (!tier) throw httpError(409, 'This tier has been removed, so the quote cannot be accepted.');
    const filled = await Quote.countDocuments({
      institution: req.user.sub,
      tierPhase: quote.tierPhase,
      status: 'accepted'
    });
    if (filled >= tier.capacity) {
      throw httpError(409, `All ${tier.capacity} slot(s) for this tier are already filled. Increase the slots or move another sponsor back to pending first.`);
    }
  }

  const previous = quote.status;
  quote.status = status;
  await quote.save();

  if (previous !== status) {
    const institution = await Institution.findById(req.user.sub).select('institutionName');
    const name = institution?.institutionName || 'A college';
    const tier = quote.tierPhase.charAt(0).toUpperCase() + quote.tierPhase.slice(1);
    const amount = '₹' + quote.vendorAmount.toLocaleString('en-IN');
    const msg = {
      accepted: { type: 'offer_accepted', title: `${name} accepted your offer`, message: `Your ${amount} offer for the ${tier} tier was accepted. Their contact details are now visible in My offers.` },
      rejected: { type: 'offer_rejected', title: `${name} declined your offer`, message: `Your ${amount} offer for the ${tier} tier was declined. You can browse other opportunities.` },
      pending: { type: 'offer_reopened', title: `${name} is reconsidering your offer`, message: `Your ${amount} offer for the ${tier} tier is awaiting a decision again.` }
    }[status];
    notify({ recipient: quote.vendor, recipientRole: 'vendor', link: 'sponsor-dashboard.html#offers', ...msg });
  }

  res.json({ quote });
}));

module.exports = router;
