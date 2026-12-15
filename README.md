# CampusConnect

A sponsorship marketplace for Indian colleges. Colleges publish **Platinum, Gold and Silver** sponsorship tiers for their events, sponsors send offers, and colleges accept or decline them, with every offer tracked from start to finish.

## Features

**Colleges**
- Publish, edit and remove sponsorship tiers (asking price in ₹, perks, sponsor slots, closing date)
- Offers inbox with sponsor contact details, comparison against the asking price, and accept/decline/undo
- Slots fill automatically, so a tier can never be oversold
- Overview of confirmed sponsorship, pending offers and open slots
- Analytics: offers per week, confirmed amount by tier, acceptance rate
- A shareable **public page** for the event (about, packages, confirmed sponsors)

**Sponsors**
- Browse open opportunities, with search by college, event or city, a tier filter and sorting
- Send an offer with a message; withdraw it while it is still pending
- Track every offer; the college's contact details are revealed once an offer is accepted
- Analytics: offers sent per week, committed amount by tier

**Platform**
- **Explore** page: public list of open opportunities, filterable by city, tier and budget
- **Notifications** bell: new offer, offer accepted/declined/reopened, offer withdrawn
- **Profile & settings** for both roles: edit organisation details, change password
- Secure accounts (bcrypt-hashed passwords, JWT sessions that expire after 7 days)
- Input validation with clear error messages, and Indian mobile number validation
- Working contact form (messages are stored in MongoDB)
- Responsive, accessible UI with no build step

## Tech stack

| Layer    | Technology |
|----------|------------|
| Server   | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| Auth     | JSON Web Tokens, bcryptjs |
| Frontend | HTML, CSS and JavaScript (no framework, no build step) |

## Getting started

Requirements: **Node.js 18+** and **MongoDB** (local, or a free MongoDB Atlas cluster).

```bash
npm install
cp env.example .env          # then set JWT_SECRET (e.g. `openssl rand -hex 32`)
npm run seed                 # optional: creates demo accounts
npm run dev                  # http://localhost:4000
```

### Demo accounts (after `npm run seed`)

| Role    | Email             | Password    |
|---------|-------------------|-------------|
| College | college@demo.in   | Demo@1234   |
| College | arts@demo.in      | Demo@1234   |
| Sponsor | zenith@demo.in · printpro@demo.in · fitzone@demo.in | Demo@1234 |
| Sponsor | sponsor@demo.in   | Demo@1234   |

## Project structure

```
server.js               App entry: middleware, routes, error handling
config/db.js            MongoDB connection with retry
middleware/             auth (JWT + role check), asyncHandler
models/                 Institution (with tiers), Vendor, Quote, Message, Notification
routes/                 institutions, vendors, quotes, public, notifications, contact
utils/                  validation, tokens, shared account logic, slot counting
scripts/seed.js         Demo data
public/                 Frontend
  css/style.css         Design system (tokens, components, layouts)
  js/common.js          Shared helpers: header/footer, session, API client, toasts
  js/auth.js            Sign-in / sign-up
  js/college-dashboard.js
  js/sponsor-dashboard.js
  js/charts.js          Dependency-free SVG/HTML charts
  js/settings.js        Profile & password forms
  js/public.js          Explore, public college page, homepage preview
  js/contact.js
  img/logo.svg          Logo and favicon
```

## API overview

| Method | Endpoint | Who | Purpose |
|--------|----------|-----|---------|
| POST | `/api/institutions/signup` · `/signin` | Public | College account |
| GET  | `/api/institutions/me` | College | Profile |
| GET/POST | `/api/institutions/tiers` | College | List / create-or-update a tier |
| DELETE | `/api/institutions/tiers/:phase` | College | Remove a tier |
| GET | `/api/institutions/quotes` | College | Offers received |
| PATCH | `/api/institutions/quotes/:id/status` | College | Accept / decline / pending |
| POST | `/api/vendors/signup` · `/signin` | Public | Sponsor account |
| GET  | `/api/vendors/me` | Sponsor | Profile |
| GET | `/api/vendors/tiers` | Sponsor | Open opportunities |
| GET/POST | `/api/vendors/quotes` | Sponsor | List / send offers |
| DELETE | `/api/vendors/quotes/:id` | Sponsor | Withdraw a pending offer |
| PATCH | `/api/institutions/me` · `/api/vendors/me` | Owner | Update profile |
| POST | `/api/institutions/password` · `/api/vendors/password` | Owner | Change password |
| GET | `/api/notifications` | Signed in | Latest notifications + unread count |
| PATCH | `/api/notifications/:id/read` · `/read-all` | Signed in | Mark as read |
| GET | `/api/public/colleges` · `/colleges/:id` | Public | Explore list, public college page |
| GET | `/api/quotes/stats` · `/phases` | Public | Platform numbers, tier info |
| POST | `/api/contact` | Public | Contact form |

## Environment variables

| Name | Required | Description |
|------|----------|-------------|
| `JWT_SECRET` | Yes | Long random string used to sign login tokens. The server refuses to start without it. |
| `MONGODB_URI` | No | Defaults to `mongodb://127.0.0.1:27017/sponsorship_portal` |
| `PORT` | No | Defaults to `4000` |
| `CORS_ORIGIN` | No | Comma-separated list of allowed origins for the API |
