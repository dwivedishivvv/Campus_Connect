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
const Quote = require('../models/Quote');
const Notification = require('../models/Notification');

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
    website: 'https://example.com',
    about: 'TechNova is a three-day national tech fest with hackathons, robotics, coding contests and startup talks. It draws 8,000+ students from 60+ colleges across Uttar Pradesh.',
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
    about: 'Utsav is our annual cultural festival featuring dance, music, theatre and a pro-night concert, with 5,000+ visitors over two days.',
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
  },
  { businessName: 'Zenith Mobiles', contactName: 'Rahul Gupta', email: 'zenith@demo.in', phone: '9811100011', industry: 'Telecom & Mobiles' },
  { businessName: 'PrintPro Studio', contactName: 'Ananya Iyer', email: 'printpro@demo.in', phone: '9811100022', industry: 'Media & Entertainment' },
  { businessName: 'FitZone Gyms', contactName: 'Karan Singh', email: 'fitzone@demo.in', phone: '9811100033', industry: 'Health & Fitness' }
];

// Demo offers: [vendorEmail, collegeEmail, tier, amount, status, daysAgo, note]
const offers = [
  ['zenith@demo.in', 'college@demo.in', 'platinum', 280000, 'pending', 2, 'Keen on the title slot. Can we add a product demo booth?'],
  ['printpro@demo.in', 'college@demo.in', 'silver', 45000, 'accepted', 20, 'We can also print your event posters at cost.'],
  ['fitzone@demo.in', 'college@demo.in', 'silver', 50000, 'accepted', 33, ''],
  ['fitzone@demo.in', 'arts@demo.in', 'silver', 35000, 'rejected', 26, ''],
  ['zenith@demo.in', 'arts@demo.in', 'gold', 120000, 'accepted', 12, 'Happy to sponsor the pro-night.'],
  ['printpro@demo.in', 'college@demo.in', 'gold', 125000, 'rejected', 40, '']
];

(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sponsorship_portal');
  const password = await bcrypt.hash(PASSWORD, 12);

  for (const c of colleges) {
    if (await Institution.exists({ email: c.email })) {
      await Institution.updateOne({ email: c.email, about: { $exists: false } }, { $set: { about: c.about, website: c.website } });
      console.log(`exists  ${c.email}`);
      continue;
    }
    await Institution.create({ ...c, password });
    console.log(`created ${c.email}`);
  }
  for (const v of vendors) {
    if (await Vendor.exists({ email: v.email })) { console.log(`exists  ${v.email}`); continue; }
    await Vendor.create({ ...v, password });
    console.log(`created ${v.email}`);
  }

  // Demo offers (only added once)
  const marker = await Vendor.findOne({ email: 'zenith@demo.in' });
  if (marker && !(await Quote.exists({ vendor: marker._id }))) {
    const docs = [];
    for (const [ve, ce, tierPhase, vendorAmount, status, daysAgo, notes] of offers) {
      const v = await Vendor.findOne({ email: ve });
      const c = await Institution.findOne({ email: ce });
      const tier = c?.tiers.find((t) => t.phase === tierPhase);
      if (!v || !tier) continue;
      const when = new Date(Date.now() - daysAgo * 864e5);
      docs.push({ vendor: v._id, institution: c._id, tierPhase, vendorAmount, institutionExpectation: tier.askingPrice,
        status, notes: notes || undefined, createdAt: when, updatedAt: when, __v: 0 });
    }
    await Quote.collection.insertMany(docs);
    console.log(`created ${docs.length} demo offers`);
  }

  // Demo notifications (only added once)
  const demoCollege = await Institution.findOne({ email: 'college@demo.in' });
  const demoSponsor = await Vendor.findOne({ email: 'sponsor@demo.in' });
  if (demoCollege && !(await Notification.exists({ recipient: demoCollege._id }))) {
    const ago = (h) => new Date(Date.now() - h * 36e5);
    const rows = [
      { recipient: demoCollege._id, recipientRole: 'institution', type: 'offer_received', title: 'New Platinum offer from Zenith Mobiles', message: '₹2,80,000 offered against your asking price of ₹3,00,000.', link: 'college-dashboard.html#offers', createdAt: ago(48) },
      { recipient: demoCollege._id, recipientRole: 'institution', type: 'offer_received', title: 'New Gold offer from Brew & Co. Cafe', message: '₹1,40,000 offered against your asking price of ₹1,50,000.', link: 'college-dashboard.html#offers', createdAt: ago(1) },
      { recipient: demoCollege._id, recipientRole: 'institution', type: 'offer_received', title: 'New Silver offer from PrintPro Studio', message: '₹45,000 offered against your asking price of ₹50,000.', link: 'college-dashboard.html#offers', read: true, createdAt: ago(24 * 20) }
    ];
    if (demoSponsor) rows.push({ recipient: demoSponsor._id, recipientRole: 'vendor', type: 'offer_reopened', title: 'Welcome to CampusConnect', message: 'Browse open opportunities and send your first offer. You will be notified here when colleges respond.', link: 'sponsor-dashboard.html#browse', createdAt: ago(2) });
    await Notification.insertMany(rows.map((r) => ({ read: false, updatedAt: r.createdAt, ...r })));
    console.log(`created ${rows.length} demo notifications`);
  }

  console.log(`\nDemo password for all accounts: ${PASSWORD}`);
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
