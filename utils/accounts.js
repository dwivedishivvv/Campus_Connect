const bcrypt = require('bcryptjs');
const { signToken } = require('./tokens');
const { EMAIL_RE, PHONE_RE, clean, normalisePhone, httpError } = require('./validate');

/**
 * Shared sign-up / sign-in logic for vendors and institutions.
 * `nameField` is the organisation name field ('businessName' | 'institutionName').
 */
const makeAccountHandlers = ({ Model, role, nameField, label, extraFields = [] }) => {
  const publicProfile = (doc) => {
    const profile = { id: doc.id, role, email: doc.email, contactName: doc.contactName, phone: doc.phone };
    profile[nameField] = doc[nameField];
    [...extraFields, 'about'].forEach((f) => { profile[f] = doc[f]; });
    return profile;
  };

  const issue = (doc) => signToken({ sub: doc.id, role, name: doc[nameField] });

  const signup = async (req, res) => {
    const body = req.body || {};
    const orgName = clean(body[nameField], 150);
    const contactName = clean(body.contactName, 80);
    const email = clean(body.email, 120).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const phone = normalisePhone(body.phone);

    if (!orgName || !contactName || !email || !password) {
      throw httpError(400, 'Please fill in all required fields.');
    }
    if (!EMAIL_RE.test(email)) throw httpError(400, 'Please enter a valid email address.');
    if (password.length < 8) throw httpError(400, 'Password must be at least 8 characters.');
    if (phone && !PHONE_RE.test(phone)) {
      throw httpError(400, 'Please enter a valid 10-digit Indian mobile number.');
    }

    if (await Model.exists({ email })) {
      throw httpError(409, `A ${label} account with this email already exists. Try signing in.`);
    }

    const data = {
      [nameField]: orgName,
      contactName,
      email,
      phone: phone || undefined,
      password: await bcrypt.hash(password, 12)
    };
    extraFields.forEach((f) => {
      const v = clean(body[f], 200);
      if (v) data[f] = v;
    });

    const doc = await Model.create(data);
    res.status(201).json({ token: issue(doc), user: publicProfile(doc) });
  };

  const signin = async (req, res) => {
    const body = req.body || {};
    const email = clean(body.email, 120).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || !password) throw httpError(400, 'Please enter your email and password.');

    const doc = await Model.findOne({ email }).select('+password');
    if (!doc || !(await bcrypt.compare(password, doc.password))) {
      throw httpError(401, 'Incorrect email or password.');
    }
    res.json({ token: issue(doc), user: publicProfile(doc) });
  };

  const me = async (req, res) => {
    const doc = await Model.findById(req.user.sub);
    if (!doc) throw httpError(404, 'Account not found.');
    res.json({ user: publicProfile(doc) });
  };

  /** Update organisation details. Email cannot be changed here. */
  const updateProfile = async (req, res) => {
    const body = req.body || {};
    const doc = await Model.findById(req.user.sub);
    if (!doc) throw httpError(404, 'Account not found.');

    if (body[nameField] !== undefined) {
      const v = clean(body[nameField], 150);
      if (!v) throw httpError(400, 'Organisation name cannot be empty.');
      doc[nameField] = v;
    }
    if (body.contactName !== undefined) {
      const v = clean(body.contactName, 80);
      if (!v) throw httpError(400, 'Contact name cannot be empty.');
      doc.contactName = v;
    }
    if (body.phone !== undefined) {
      const phone = normalisePhone(body.phone);
      if (phone && !PHONE_RE.test(phone)) throw httpError(400, 'Please enter a valid 10-digit Indian mobile number.');
      doc.phone = phone || undefined;
    }
    [...extraFields, 'about'].forEach((f) => {
      if (body[f] !== undefined) doc[f] = clean(body[f], f === 'about' ? 1000 : 200) || undefined;
    });

    await doc.save();
    res.json({ token: issue(doc), user: publicProfile(doc) });
  };

  const changePassword = async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword) {
      throw httpError(400, 'Please enter your current and new password.');
    }
    if (newPassword.length < 8) throw httpError(400, 'New password must be at least 8 characters.');
    const doc = await Model.findById(req.user.sub).select('+password');
    if (!doc) throw httpError(404, 'Account not found.');
    if (!(await bcrypt.compare(currentPassword, doc.password))) throw httpError(400, 'Your current password is incorrect.');
    doc.password = await bcrypt.hash(newPassword, 12);
    await doc.save();
    res.json({ ok: true });
  };

  return { signup, signin, me, updateProfile, changePassword };
};

module.exports = { makeAccountHandlers };
