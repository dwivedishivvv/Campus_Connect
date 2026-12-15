/* ==========================================================================
   CampusConnect — shared helpers used on every page
   - Session (login token) storage
   - API client with friendly error messages
   - Formatting (₹ INR, dates, tier names) and HTML escaping
   - Site header / footer rendering
   - Toast notifications and confirm dialog
   ========================================================================== */
(() => {
  const SESSION_KEY = 'cc_session';

  /* ---------- Escaping & formatting ---------- */
  const esc = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
  const money = (v) => inr.format(Number(v || 0));
  const date = (v) => (v ? new Date(v).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
  const relative = (v) => {
    if (!v) return '';
    const diff = (Date.now() - new Date(v).getTime()) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} hr ago`;
    if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} day(s) ago`;
    return date(v);
  };
  const cap = (s = '') => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
  const initials = (name = '') =>
    name.replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || 'CC';

  const TIERS = {
    platinum: { label: 'Platinum', blurb: 'Title sponsor · top visibility' },
    gold: { label: 'Gold', blurb: 'Premium branding & stall' },
    silver: { label: 'Silver', blurb: 'Logo placement & mentions' }
  };
  const tierBadge = (phase) => `<span class="tier-badge tier-${esc(phase)}">${esc(TIERS[phase]?.label || cap(phase))}</span>`;

  const STATUS = { pending: 'Awaiting decision', accepted: 'Accepted', rejected: 'Declined' };
  const statusBadge = (status) => `<span class="status status-${esc(status)}">${esc(STATUS[status] || cap(status))}</span>`;

  /* ---------- Icons (inline SVG, stroke = currentColor) ---------- */
  const ICON_PATHS = {
    building: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1m4 0h1M9 13h1m4 0h1M9 17h1m4 0h1"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
    pin: '<path d="M12 21s-7-6.2-7-11a7 7 0 1 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5z"/><path d="m3 13 9 5 9-5"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
    check: '<path d="m5 12 5 5 9-10"/>',
    rupee: '<path d="M7 4h10M7 9h10M14 20 7 13h3a4 4 0 0 0 0-9"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    chart: '<path d="M4 20V10m6 10V4m6 16v-7m4 7H2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'
  };
  const icon = (name, size = 20) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;

  /* ---------- Session ---------- */
  const decode = (token) => {
    try {
      const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(decodeURIComponent(escape(atob(part))));
    } catch {
      return null;
    }
  };

  const session = {
    get() {
      try {
        const s = JSON.parse(localStorage.getItem(SESSION_KEY));
        if (!s?.token) return null;
        const payload = decode(s.token);
        if (!payload || (payload.exp && payload.exp * 1000 < Date.now())) {
          localStorage.removeItem(SESSION_KEY);
          return null;
        }
        return s;
      } catch {
        return null;
      }
    },
    set(token, user) {
      const payload = decode(token) || {};
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        token,
        role: payload.role,
        name: payload.name || user?.businessName || user?.institutionName || 'My account',
        contactName: user?.contactName || ''
      }));
      // Remove keys used by the old version of the site.
      localStorage.removeItem('vendorToken');
      localStorage.removeItem('institutionToken');
    },
    clear() { localStorage.removeItem(SESSION_KEY); }
  };

  const ROLE = {
    institution: { label: 'College', dashboard: 'college-dashboard.html' },
    vendor: { label: 'Sponsor', dashboard: 'sponsor-dashboard.html' }
  };

  const signOut = () => {
    session.clear();
    window.location.href = 'signin.html';
  };

  /* ---------- API client ---------- */
  const api = async (url, { method = 'GET', body, auth = true } = {}) => {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const s = session.get();
    if (auth && s) headers.Authorization = `Bearer ${s.token}`;

    let res;
    try {
      res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
    } catch {
      throw new Error('Cannot reach the server. Check your internet connection and try again.');
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && auth && s) {
      session.clear();
      window.location.href = `signin.html?expired=1&role=${s.role === 'vendor' ? 'sponsor' : 'college'}`;
      throw new Error('Your session has expired.');
    }
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  };

  /** Redirect to sign-in unless logged in with `role`. Returns the session. */
  const requireRole = (role) => {
    const s = session.get();
    if (!s || s.role !== role) {
      const r = role === 'vendor' ? 'sponsor' : 'college';
      window.location.replace(`signin.html?role=${r}&next=${encodeURIComponent(location.pathname.slice(1))}`);
      return null;
    }
    return s;
  };

  /* ---------- Toasts ---------- */
  const toast = (message, type = 'success') => {
    let region = document.querySelector('.toast-region');
    if (!region) {
      region = document.createElement('div');
      region.className = 'toast-region';
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      document.body.append(region);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<span class="toast-icon">${type === 'error' ? '!' : type === 'info' ? 'i' : '✓'}</span><span>${esc(message)}</span>`;
    region.append(el);
    setTimeout(() => el.remove(), type === 'error' ? 6000 : 4000);
  };

  /* ---------- Confirm dialog ---------- */
  const confirmDialog = ({ title, message, confirmText = 'Confirm', danger = false }) =>
    new Promise((resolve) => {
      const dlg = document.createElement('dialog');
      dlg.className = 'modal';
      dlg.innerHTML = `
        <div class="modal-head"><div><h2>${esc(title)}</h2></div></div>
        <div class="modal-body"><p class="mb-0">${esc(message)}</p></div>
        <div class="modal-foot">
          <button type="button" class="btn btn-secondary" data-act="cancel">Cancel</button>
          <button type="button" class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'}" data-act="ok">${esc(confirmText)}</button>
        </div>`;
      document.body.append(dlg);
      const done = (v) => { dlg.close(); dlg.remove(); resolve(v); };
      dlg.addEventListener('click', (e) => {
        if (e.target === dlg) done(false);
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (act) done(act === 'ok');
      });
      dlg.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });
      dlg.showModal();
      dlg.querySelector('[data-act="ok"]').focus();
    });

  /* ---------- Form helpers ---------- */
  const setBusy = (button, busy, busyText = 'Please wait…') => {
    if (!button) return;
    if (busy) {
      button.dataset.label = button.innerHTML;
      button.disabled = true;
      button.innerHTML = `<span class="spinner" aria-hidden="true"></span>${esc(busyText)}`;
    } else {
      button.disabled = false;
      if (button.dataset.label) button.innerHTML = button.dataset.label;
    }
  };

  const showAlert = (el, message, type = 'error') => {
    if (!el) return;
    el.className = `alert alert-${type}`;
    el.textContent = message;
    el.hidden = !message;
  };

  const formData = (form) => {
    const data = {};
    new FormData(form).forEach((v, k) => { data[k] = typeof v === 'string' ? v.trim() : v; });
    return data;
  };

  /* ---------- Header & footer ---------- */
  const NAV = [
    { href: 'index.html', label: 'Home' },
    { href: 'features.html', label: 'How it works' },
    { href: 'about.html', label: 'About' },
    { href: 'contact.html', label: 'Contact' }
  ];

  const brand = () => `<a class="brand" href="index.html" aria-label="CampusConnect home"><span class="brand-mark">CC</span><span>Campus<em>Connect</em></span></a>`;

  const renderHeader = () => {
    const mount = document.getElementById('site-header');
    if (!mount) return;
    const page = location.pathname.split('/').pop() || 'index.html';
    const s = session.get();
    const role = s ? ROLE[s.role] : null;

    const links = NAV.map((n) =>
      `<a class="nav-link" href="${n.href}" ${page === n.href ? 'aria-current="page"' : ''}>${n.label}</a>`).join('');

    const actions = s && role
      ? `<a class="btn btn-primary btn-sm" href="${role.dashboard}">Dashboard</a>
         <div class="nav-user" title="Signed in as ${esc(s.name)}">
           <span class="avatar">${esc(initials(s.name))}</span>
           <span class="nav-user-text"><strong>${esc(s.name)}</strong><small>${role.label} account</small></span>
         </div>
         <button type="button" class="btn btn-ghost btn-sm" data-signout>Sign out</button>`
      : `<a class="btn btn-ghost btn-sm" href="signin.html">Sign in</a>
         <a class="btn btn-primary btn-sm" href="signup.html">Get started</a>`;

    mount.outerHTML = `
      <a class="skip-link" href="#main">Skip to content</a>
      <header class="site-header">
        <div class="container">
          ${brand()}
          <button class="nav-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="site-nav">${icon('menu', 22)}</button>
          <nav class="nav" id="site-nav" aria-label="Main">
            ${links}
            <div class="nav-actions">${actions}</div>
          </nav>
        </div>
      </header>`;

    const toggle = document.querySelector('.nav-toggle');
    const nav = document.getElementById('site-nav');
    toggle?.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    document.querySelector('[data-signout]')?.addEventListener('click', signOut);
  };

  const renderFooter = () => {
    const mount = document.getElementById('site-footer');
    if (!mount) return;
    mount.outerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div>
              ${brand()}
              <p class="small" style="margin-top:1rem;max-width:320px">The sponsorship marketplace for Indian colleges. Publish your event's sponsorship tiers, receive offers from brands, and close deals in one place.</p>
            </div>
            <div>
              <h4>Platform</h4>
              <ul>
                <li><a href="features.html">How it works</a></li>
                <li><a href="signup.html?role=college">Register a college</a></li>
                <li><a href="signup.html?role=sponsor">Become a sponsor</a></li>
                <li><a href="signin.html">Sign in</a></li>
              </ul>
            </div>
            <div>
              <h4>Company</h4>
              <ul>
                <li><a href="about.html">About us</a></li>
                <li><a href="contact.html">Contact</a></li>
              </ul>
            </div>
            <div>
              <h4>Support</h4>
              <ul>
                <li><a href="index.html#faq">FAQs</a></li>
                <li><a href="contact.html?topic=support">Help &amp; support</a></li>
              </ul>
            </div>
          </div>
          <div class="footer-bottom">
            <span>© ${new Date().getFullYear()} CampusConnect. All rights reserved.</span>
            <span>Made for colleges and brands across India</span>
          </div>
        </div>
      </footer>`;
  };

  document.addEventListener('DOMContentLoaded', () => {
    renderHeader();
    renderFooter();
  });

  window.CC = {
    esc, money, date, relative, cap, initials, icon, TIERS, tierBadge, STATUS, statusBadge,
    session, ROLE, signOut, api, requireRole, toast, confirmDialog, setBusy, showAlert, formData
  };
})();
