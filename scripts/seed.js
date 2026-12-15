/**
 * Create demo accounts so you can try the platform straight away.
 *   npm run seed
 * Safe to run more than once: existing demo accounts are left untouched.
 */
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Institution = require('../models/Institution');
const Vendor = require('../models/Vendor');

const PASSWORD = 'Demo@1234';
const inDays = (n) => new Date(Date.now() + n * 864e5);

const colleges = [
  {
    institutionName: 'Demo Institute of Technology',
    eventName: 'TechNova 2027 — Annual Tech Fest',
    contactName: 'Priya Sharma',
    email: 'college@demo.in',
    phone: '9876543210',
    city: 'Lucknow',
    tiers: [
      { phase: 'platinum', askingPrice: 300000, capacity: 1, perks: 'Title sponsor ("TechNova presented by …"), logo on main stage, 5-minute keynote slot, social media shout-outs', expiresAt: inDays(45) },
      { phase: 'gold', askingPrice: 150000, capacity: 3, perks: 'Logo on banners and T-shirts, stall at the venue, 2 social media posts', expiresAt: inDays(45) },
      { phase: 'silver', askingPrice: 50000, capacity: 6, perks: 'Logo on event website and brochure, mention during closing ceremony', expiresAt: inDays(45) }
    ]
  },
  {
    institutionName: 'Riverside College of Arts',
    eventName: 'Utsav — Cultural Festival',
    contactName: 'Arjun Mehta',
    email: 'arts@demo.in',
    phone: '9811122233',
    city: 'Pune',
    tiers: [
      { phase: 'gold', askingPrice: 120000, capacity: 2, perks: 'Branding at the main concert, stall space, logo on passes', expiresAt: inDays(30) },
      { phase: 'silver', askingPrice: 40000, capacity: 5, perks: 'Logo on posters and website', expiresAt: inDays(30) }
    ]
  }
];

const vendors = [
  {
    businessName: 'Brew & Co. Cafe',
    contactName: 'Neha Verma',
    email: 'sponsor@demo.in',
    phone: '9988776655',
    industry: 'Food & Beverage',
    companyUrl: 'https://example.com'
  }
];

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sponsorship_portal');
  const password = await bcrypt.hash(PASSWORD, 12);

  for (const c of colleges) {
    if (await Institution.exists({ email: c.email })) { console.log(`exists  ${c.email}`); continue; }
    await Institution.create({ ...c, password });
    console.log(`created ${c.email}`);
  }
  for (const v of vendors) {
    if (await Vendor.exists({ email: v.email })) { console.log(`exists  ${v.email}`); continue; }
    await Vendor.create({ ...v, password });
    console.log(`created ${v.email}`);
  }

  console.log(`\nDemo password for all accounts: ${PASSWORD}`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
