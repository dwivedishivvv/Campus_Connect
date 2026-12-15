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
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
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
        if (!s.id) s.id = payload.sub;
        return s;
      } catch {
        return null;
      }
    },
    set(token, user) {
      const payload = decode(token) || {};
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        token,
        id: payload.sub,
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
    if (s && s.role !== role && ROLE[s.role]) {
      // Signed in, but as the other kind of account: send them to their own dashboard.
      window.location.replace(`${ROLE[s.role].dashboard}?denied=${role === 'vendor' ? 'sponsor' : 'college'}`);
      return null;
    }
    if (!s) {
      const r = role === 'vendor' ? 'sponsor' : 'college';
      window.location.replace(`signin.html?role=${r}&next=${encodeURIComponent(location.pathname.slice(1))}`);
      return null;
    }
    return s;
  };

  /* ---------- Role choice (College / Sponsor) ----------
     Remembered in localStorage so the welcome popup is shown once, and so
     sign-in/sign-up open on the right role even after a refresh. This is a
     UI preference only: access is always enforced by the server per token. */
  const ROLE_CHOICE_KEY = 'cc_role_choice';
  const roleChoice = {
    get() { return localStorage.getItem(ROLE_CHOICE_KEY); },
    set(v) { if (['college', 'sponsor', 'browse'].includes(v)) localStorage.setItem(ROLE_CHOICE_KEY, v); }
  };

  const GATE_ICONS = {
    college: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3.3 2.2 8.7 2.2 12 0v-5"/><path d="M22 10v6"/>',
    sponsor: '<path d="m11 17 2 2a1.4 1.4 0 0 0 2-2"/><path d="m14 14 2.5 2.5a1.4 1.4 0 0 0 2-2l-3.9-3.9a2 2 0 0 0-2.8 0l-.9.9a1.4 1.4 0 0 1-2-2l2.8-2.8a4.2 4.2 0 0 1 5.5-.4l.5.3A4 4 0 0 0 20 7h2v8"/><path d="M2 7h2a4 4 0 0 0 2.3-.7L8 5"/><path d="m21 15-1.5 1.5M2 6v9h2l4.7 4.6a1.4 1.4 0 0 0 2-2"/>'
  };

  /** Show the "College or Sponsor?" welcome dialog. */
  const openRoleGate = ({ current } = {}) => {
    if (document.querySelector('dialog.role-gate')) return;
    const card = (r, title, text, points) => `
      <article class="role-card ${current === r ? 'is-current' : ''}" data-gate-role="${r}">
        <span class="role-card-icon"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GATE_ICONS[r]}</svg></span>
        <h3 id="gate-${r}-title">${title}</h3>
        <p>${text}</p>
        <ul class="role-points">${points.map((p) => `<li>${p}</li>`).join('')}</ul>
        <a class="btn btn-primary btn-block" href="signup.html?role=${r}" data-gate-go="${r}" aria-describedby="gate-${r}-title">Continue as ${title}</a>
        <a class="role-signin" href="signin.html?role=${r}" data-gate-go="${r}">I already have a ${title.toLowerCase()} account</a>
      </article>`;

    const dlg = document.createElement('dialog');
    dlg.className = 'modal role-gate';
    dlg.setAttribute('aria-labelledby', 'gate-title');
    dlg.setAttribute('aria-describedby', 'gate-sub');
    dlg.innerHTML = `
      <button type="button" class="icon-btn role-gate-close" data-gate-skip aria-label="Close and browse the site">${icon('x', 20)}</button>
      <div class="role-gate-head">
        <img src="/img/logo.svg" alt="" width="52" height="52">
        <h2 id="gate-title">Welcome to CampusConnect!</h2>
        <p id="gate-sub">How would you like to continue?</p>
      </div>
      <div class="role-cards">
        ${card('college', 'College', 'Manage your events, publish sponsorship packages and connect with potential sponsors.',
          ['Publish Platinum, Gold &amp; Silver tiers', 'Compare and accept sponsor offers', 'Track slots and funds raised'])}
        ${card('sponsor', 'Sponsor', 'Discover college events, explore sponsorship opportunities and promote your brand.',
          ['Browse fests across India', 'Filter by city, tier and budget', 'Send offers and track replies'])}
      </div>
      <div class="role-gate-foot">
        <span>Just looking around?</span>
        <a href="explore.html" data-gate-go="browse">Explore opportunities without signing in →</a>
      </div>`;
    document.body.append(dlg);

    const close = () => { dlg.close(); dlg.remove(); };
    dlg.addEventListener('click', (e) => {
      const go = e.target.closest('[data-gate-go]');
      if (go) { roleChoice.set(go.dataset.gateGo); return; } // link navigates normally
      if (e.target.closest('[data-gate-skip]') || e.target === dlg) {
        if (!roleChoice.get()) roleChoice.set('browse');
        close();
        return;
      }
      // Clicking anywhere on a card picks that role.
      const c = e.target.closest('[data-gate-role]');
      if (c && !e.target.closest('a')) c.querySelector('.btn').click();
    });
    dlg.addEventListener('cancel', () => { if (!roleChoice.get()) roleChoice.set('browse'); setTimeout(() => dlg.remove(), 0); });
    dlg.showModal();
    dlg.querySelector(current ? `[data-gate-role="${current}"] .btn` : '.role-card .btn').focus();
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
    { href: 'explore.html', label: 'Explore' },
    { href: 'features.html', label: 'How it works' },
    { href: 'about.html', label: 'About' },
    { href: 'contact.html', label: 'Contact' }
  ];

  const brand = () =>
    '<a class="brand" href="index.html" aria-label="CampusConnect home"><img src="/img/logo.svg" alt="" width="36" height="36"><span class="brand-word">Campus<em>Connect</em></span></a>';

  /* ---------- Notifications (bell) ---------- */
  const NOTIF_STYLE = {
    offer_received: ['info', 'inbox'],
    offer_accepted: ['good', 'check'],
    offer_rejected: ['bad', 'x'],
    offer_reopened: ['info', 'clock'],
    offer_withdrawn: ['bad', 'x']
  };

  const mountNotifications = () => {
    const bell = document.querySelector('[data-bell]');
    const panel = document.querySelector('[data-bell-panel]');
    if (!bell || !panel) return;
    let items = [];

    const paint = (unread) => {
      const badge = bell.querySelector('.bell-badge');
      badge.hidden = !unread;
      badge.textContent = unread > 9 ? '9+' : unread;
      bell.setAttribute('aria-label', unread ? 'Notifications, ' + unread + ' unread' : 'Notifications');
      panel.querySelector('.notif-list').innerHTML = items.length
        ? items.map((n) => {
            const [tone, ic] = NOTIF_STYLE[n.type] || ['info', 'inbox'];
            return '<a class="notif ' + (n.read ? '' : 'unread') + '" href="' + esc(n.link || '#') + '" data-notif="' + n._id + '">' +
              '<span class="notif-icon ' + tone + '">' + icon(ic, 16) + '</span>' +
              '<span class="notif-body"><span class="notif-title">' + esc(n.title) + '</span>' +
              (n.message ? '<span class="notif-msg" style="display:block">' + esc(n.message) + '</span>' : '') +
              '<span class="notif-time" style="display:block">' + esc(relative(n.createdAt)) + '</span></span></a>';
          }).join('')
        : '<div class="notif-empty">' + icon('inbox', 28).replace('<svg', '<svg style="margin:0 auto .6rem;color:var(--ink-400)"') + "You're all caught up.<br>New activity will appear here.</div>";
    };

    const load = async () => {
      try {
        const data = await api('/api/notifications');
        items = data.notifications;
        paint(data.unread);
      } catch { /* ignore */ }
    };

    bell.addEventListener('click', (e) => {
      e.stopPropagation();
      closeMenus(panel);
      panel.hidden = !panel.hidden;
      bell.setAttribute('aria-expanded', String(!panel.hidden));
      if (!panel.hidden) load();
    });
    panel.addEventListener('click', async (e) => {
      e.stopPropagation();
      if (e.target.closest('[data-read-all]')) {
        await api('/api/notifications/read-all', { method: 'PATCH' }).catch(() => {});
        items.forEach((n) => { n.read = true; });
        paint(0);
        return;
      }
      const a = e.target.closest('[data-notif]');
      if (a) {
        api('/api/notifications/' + a.dataset.notif + '/read', { method: 'PATCH' }).catch(() => {});
        const target = a.getAttribute('href');
        if (target && target.split('#')[0] === location.pathname.split('/').pop()) {
          e.preventDefault();
          location.hash = target.split('#')[1] || '';
          panel.hidden = true;
          window.dispatchEvent(new Event('cc:refresh'));
          load();
        }
      }
    });
    load();
    setInterval(load, 30000);
    window.addEventListener('cc:refresh', load);
  };

  const closeMenus = (except) => {
    document.querySelectorAll('.dropdown').forEach((d) => { if (d !== except) d.hidden = true; });
    document.querySelectorAll('[aria-expanded][data-bell], [aria-expanded][data-account]').forEach((b) => {
      if (!except || b.nextElementSibling !== except) b.setAttribute('aria-expanded', 'false');
    });
  };

  const renderHeader = () => {
    const mount = document.getElementById('site-header');
    if (!mount) return;
    const page = location.pathname.split('/').pop() || 'index.html';
    const s = session.get();
    const role = s ? ROLE[s.role] : null;

    const links = NAV.map((n) =>
      '<a class="nav-link" href="' + n.href + '" ' + (page === n.href ? 'aria-current="page"' : '') + '>' + n.label + '</a>').join('');

    const actions = s && role
      ? '<a class="btn btn-primary btn-sm" href="' + role.dashboard + '">Dashboard</a>' +
        '<div class="menu-wrap">' +
          '<button type="button" class="bell" data-bell aria-haspopup="true" aria-expanded="false" aria-label="Notifications">' + icon('bell', 19) + '<span class="bell-badge" hidden>0</span></button>' +
          '<div class="dropdown" data-bell-panel hidden>' +
            '<div class="dropdown-head"><strong>Notifications</strong><button type="button" class="link-btn" data-read-all>Mark all as read</button></div>' +
            '<div class="notif-list"></div>' +
          '</div>' +
        '</div>' +
        '<div class="menu-wrap">' +
          '<button type="button" class="nav-user" data-account aria-haspopup="true" aria-expanded="false" title="Signed in as ' + esc(s.name) + '">' +
            '<span class="avatar">' + esc(initials(s.name)) + '</span>' +
            '<span class="nav-user-text"><strong>' + esc(s.name) + '</strong><small>' + role.label + ' account</small></span>' +
            icon('chevron', 16) +
          '</button>' +
          '<div class="dropdown sm" hidden><ul class="menu-list">' +
            '<li><a href="' + role.dashboard + '">' + icon('chart', 17) + ' Dashboard</a></li>' +
            '<li><a href="' + role.dashboard + '#settings">' + icon('settings', 17) + ' Profile &amp; settings</a></li>' +
            (s.role === 'institution' ? '<li><a href="college.html?id=' + esc(s.id || '') + '" data-public-page>' + icon('globe', 17) + ' View public page</a></li>' : '') +
            '<li class="menu-sep"></li>' +
            '<li><button type="button" class="danger" data-signout>' + icon('logout', 17) + ' Sign out</button></li>' +
          '</ul></div>' +
        '</div>'
      : (() => {
          const r = roleChoice.get();
          const q = r === 'college' || r === 'sponsor' ? '?role=' + r : '';
          return '<a class="btn btn-ghost btn-sm" href="signin.html' + q + '">Sign in</a>' +
            '<a class="btn btn-primary btn-sm" href="signup.html' + q + '">Get started</a>';
        })();

    mount.outerHTML =
      '<a class="skip-link" href="#main">Skip to content</a>' +
      '<header class="site-header"><div class="container">' + brand() +
        '<button class="nav-toggle" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="site-nav">' + icon('menu', 22) + '</button>' +
        '<nav class="nav" id="site-nav" aria-label="Main">' + links + '<div class="nav-actions">' + actions + '</div></nav>' +
      '</div></header>';

    const toggle = document.querySelector('.nav-toggle');
    const nav = document.getElementById('site-nav');
    toggle?.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });

    const account = document.querySelector('[data-account]');
    account?.addEventListener('click', (e) => {
      e.stopPropagation();
      const menu = account.nextElementSibling;
      closeMenus(menu);
      menu.hidden = !menu.hidden;
      account.setAttribute('aria-expanded', String(!menu.hidden));
    });
    document.addEventListener('click', () => closeMenus());
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenus(); });
    document.querySelectorAll('[data-signout]').forEach((b) => b.addEventListener('click', signOut));
    document.querySelectorAll('.menu-list a').forEach((a) => a.addEventListener('click', () => {
      // Same-page hash links (e.g. #settings) should switch the dashboard tab.
      if (a.getAttribute('href').split('#')[0] === page) setTimeout(() => window.dispatchEvent(new Event('hashchange')), 0);
    }));
    if (s) mountNotifications();
  };

  /* ---------- Scroll reveal & count-up ---------- */
  const reveal = () => {
    const els = document.querySelectorAll('[data-reveal]');
    if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-visible')); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
  };

  const countUp = (el, to, format = (n) => Math.round(n).toLocaleString('en-IN')) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = format(to); return; }
    const start = performance.now();
    const dur = 900;
    const step = (t) => {
      const p = Math.min(1, (t - start) / dur);
      el.textContent = format(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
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
                <li><a href="explore.html">Explore opportunities</a></li>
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

  const page = location.pathname.split('/').pop() || 'index.html';
  const current = session.get();
  const cameFromSite = (() => { try { return new URL(document.referrer).origin === location.origin; } catch { return false; } })();
  if (current && ROLE[current.role] && page === 'index.html' && !cameFromSite) {
    // Fresh visit (typed URL, bookmark, external link): skip the marketing page.
    window.location.replace(ROLE[current.role].dashboard);
  }

  document.addEventListener('DOMContentLoaded', () => {
    if (!session.get() && document.body.hasAttribute('data-role-gate') && !roleChoice.get()) openRoleGate();
    const denied = new URLSearchParams(location.search).get('denied');
    if (denied && session.get()) {
      history.replaceState(null, '', location.pathname + location.hash);
      setTimeout(() => toast(`That page is only for ${denied === 'sponsor' ? 'sponsor' : 'college'} accounts. You're signed in as a ${ROLE[session.get().role].label.toLowerCase()}, so we brought you to your dashboard.`, 'info'), 300);
    }
    renderHeader();
    renderFooter();
    reveal();
  });

  window.CC = {
    esc, money, date, relative, cap, initials, icon, TIERS, tierBadge, STATUS, statusBadge,
    session, ROLE, signOut, api, requireRole, toast, confirmDialog, setBusy, showAlert, formData, brand, reveal, countUp, roleChoice, openRoleGate
  };
})();
