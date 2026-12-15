const { Types } = require('mongoose');

const PHASES = ['platinum', 'gold', 'silver'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Indian mobile numbers: optional +91 / 0 prefix, then 10 digits starting 6-9.
const PHONE_RE = /^(?:\+?91[\s-]?|0)?[6-9]\d{9}$/;

const isObjectId = (value) => Types.ObjectId.isValid(value) && String(new Types.ObjectId(value)) === String(value);

/** Trim a string and cap its length; returns '' for non-strings. */
const clean = (value, max = 200) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

/** Parse a finite number, or return null. */
const toNumber = (value) => {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
};

const normalisePhone = (value) => clean(value, 20).replace(/[\s-]/g, '');

/** Small helper so routes can `throw httpError(400, '...')`. */
const httpError = (status, message) => Object.assign(new Error(message), { status, expose: true });

module.exports = { PHASES, EMAIL_RE, PHONE_RE, isObjectId, clean, toNumber, normalisePhone, httpError };
