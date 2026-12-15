const Quote = require('../models/Quote');

/**
 * Count accepted quotes per institution+phase.
 * Returns a Map keyed by `${institutionId}:${phase}`.
 */
const acceptedCounts = async (institutionIds) => {
  const rows = await Quote.aggregate([
    { $match: { institution: { $in: institutionIds }, status: 'accepted' } },
    { $group: { _id: { institution: '$institution', phase: '$tierPhase' }, count: { $sum: 1 } } }
  ]);
  return new Map(rows.map((r) => [`${r._id.institution}:${r._id.phase}`, r.count]));
};

const isExpired = (tier) => Boolean(tier.expiresAt && new Date(tier.expiresAt) < startOfToday());

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

module.exports = { acceptedCounts, isExpired };
