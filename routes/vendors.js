const { Router } = require('express');
const Vendor = require('../models/Vendor');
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
  Model: Vendor,
  role: 'vendor',
  nameField: 'businessName',
  label: 'sponsor',
  extraFields: ['companyUrl', 'industry']
});

router.post('/signup', wrap(account.signup));
router.post('/signin', wrap(account.signin));
router.get('/me', auth('vendor'), wrap(account.me));
router.patch('/me', auth('vendor'), wrap(account.updateProfile));
router.post('/password', auth('vendor'), wrap(account.changePassword));

const PHASE_ORDER = Object.fromEntries(PHASES.map((p, i) => [p, i]));

/** All open sponsorship tiers (not expired), with slot usage and this vendor's latest quote. */
router.get('/tiers', auth('vendor'), wrap(async (req, res) => {
  const institutions = await Institution.find({ 'tiers.0': { $exists: true } })
    .select('institutionName contactName city eventName tiers')
    .lean();

  const counts = await acceptedCounts(institutions.map((i) => i._id));
  const myQuotes = await Quote.find({ vendor: req.user.sub }).sort('-createdAt').lean();
  const myLatest = new Map();
  myQuotes.forEach((q) => {
    const key = `${q.institution}:${q.tierPhase}`;
    if (!myLatest.has(key)) myLatest.set(key, q.status);
  });

  const result = institutions
    .map((inst) => ({
      ...inst,
      tiers: inst.tiers
        .filter((t) => !isExpired(t))
        .map((t) => {
          const key = `${inst._id}:${t.phase}`;
          const slotsFilled = counts.get(key) || 0;
          return { ...t, slotsFilled, isFull: slotsFilled >= t.capacity, myQuoteStatus: myLatest.get(key) || null };
        })
        .sort((a, b) => PHASE_ORDER[a.phase] - PHASE_ORDER[b.phase])
    }))
    .filter((inst) => inst.tiers.length > 0);

  res.json({ institutions: result });
}));

router.post('/quotes', auth('vendor'), wrap(async (req, res) => {
  const body = req.body || {};
  const institutionId = clean(body.institutionId, 40);
  const tierPhase = clean(body.tierPhase, 20).toLowerCase();
  const vendorAmount = toNumber(body.vendorAmount);
  const notes = clean(body.notes, 1000);

  if (!isObjectId(institutionId)) throw httpError(400, 'Please choose a college.');
  if (!PHASES.includes(tierPhase)) throw httpError(400, 'Please choose a sponsorship tier.');
  if (vendorAmount === null || vendorAmount <= 0) throw httpError(400, 'Please enter an offer amount greater than ₹0.');

  const institution = await Institution.findById(institutionId);
  if (!institution) throw httpError(404, 'College not found.');

  const tier = institution.tiers.find((t) => t.phase === tierPhase);
  if (!tier) throw httpError(400, 'This tier is no longer available.');
  if (isExpired(tier)) throw httpError(400, 'This tier has closed and is no longer accepting offers.');

  const filled = await Quote.countDocuments({ institution: institution._id, tierPhase, status: 'accepted' });
  if (filled >= tier.capacity) throw httpError(409, 'All sponsor slots for this tier are already filled.');

  const duplicate = await Quote.exists({
    vendor: req.user.sub,
    institution: institution._id,
    tierPhase,
    status: { $in: ['pending', 'accepted'] }
  });
  if (duplicate) {
    throw httpError(409, 'You already have an active offer for this tier. Withdraw it first to send a new one.');
  }

  const quote = await Quote.create({
    vendor: req.user.sub,
    institution: institution._id,
    tierPhase,
    vendorAmount,
    institutionExpectation: tier.askingPrice,
    notes: notes || undefined
  });

  const vendor = await Vendor.findById(req.user.sub).select('businessName');
  notify({
    recipient: institution._id,
    recipientRole: 'institution',
    type: 'offer_received',
    title: `New ${tierPhase.charAt(0).toUpperCase() + tierPhase.slice(1)} offer from ${vendor?.businessName || 'a sponsor'}`,
    message: `₹${vendorAmount.toLocaleString('en-IN')} offered against your asking price of ₹${tier.askingPrice.toLocaleString('en-IN')}.`,
    link: 'college-dashboard.html#offers'
  });

  res.status(201).json({ quote });
}));

router.get('/quotes', auth('vendor'), wrap(async (req, res) => {
  const quotes = await Quote.find({ vendor: req.user.sub })
    .populate('institution', 'institutionName contactName email phone city eventName')
    .sort('-createdAt');
  res.json({ quotes });
}));

/** Withdraw an offer that has not been decided yet. */
router.delete('/quotes/:id', auth('vendor'), wrap(async (req, res) => {
  const { id } = req.params;
  if (!isObjectId(id)) throw httpError(400, 'Invalid quote reference.');

  const quote = await Quote.findOne({ _id: id, vendor: req.user.sub });
  if (!quote) throw httpError(404, 'Quote not found.');
  if (quote.status !== 'pending') throw httpError(409, 'Only pending offers can be withdrawn.');

  await quote.deleteOne();
  const vendor = await Vendor.findById(req.user.sub).select('businessName');
  notify({
    recipient: quote.institution,
    recipientRole: 'institution',
    type: 'offer_withdrawn',
    title: `${vendor?.businessName || 'A sponsor'} withdrew their offer`,
    message: `The ₹${quote.vendorAmount.toLocaleString('en-IN')} offer for your ${quote.tierPhase} tier was withdrawn.`,
    link: 'college-dashboard.html#offers'
  });
  res.json({ ok: true });
}));

module.exports = router;
