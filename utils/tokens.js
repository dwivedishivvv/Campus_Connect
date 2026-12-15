const jwt = require('jsonwebtoken');

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET is missing or too short. Set a long random value in .env');
  }
  return secret;
};

const signToken = (payload) => jwt.sign(payload, getSecret(), { expiresIn: '7d' });
const verifyToken = (token) => jwt.verify(token, getSecret());

module.exports = { signToken, verifyToken, getSecret };
