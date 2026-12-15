const { Router } = require('express');
const Institution = require('../models/Institution');
const Vendor = require('../models/Vendor');
const Quote = require('../models/Quote');
const wrap = require('../middleware/asyncHandler');

const router = Router();

router.get('/phases', (_req, res) => {
  res.json({
    phases: [
      { phase: 'platinum', description: 'Title sponsorship with exclusive, headline visibility' },
      { phase: 'gold', description: 'Premium visibility and co-branding' },
      { phase: 'silver', description: 'Enhanced placement and campus activations' }
    ]
  });
});

/** Public platform numbers for the homepage. */
router.get('/stats', wrap(async (_req, res) => {
  const [colleges, sponsors, deals] = await Promise.all([
    Institution.countDocuments(),
    Vendor.countDocuments(),
    Quote.countDocuments({ status: 'accepted' })
  ]);
  res.json({ colleges, sponsors, deals });
}));

module.exports = router;
