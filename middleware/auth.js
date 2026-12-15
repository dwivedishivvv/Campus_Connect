const { verifyToken } = require('../utils/tokens');

/**
 * Require a valid login token. Pass a role ('vendor' | 'institution') to
 * restrict the route to that kind of account.
 */
const auth = (role) => (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.cookies?.token;

  if (!token) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }

  if (role && payload.role !== role) {
    return res.status(403).json({ error: 'This area is not available for your account type.' });
  }

  req.user = payload;
  next();
};

module.exports = auth;
