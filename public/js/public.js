/* ==========================================================================
   Public pages: Explore (list of open opportunities), College profile, and
   the homepage "live opportunities" preview.
   Data: GET /api/public/colleges, /api/public/colleges/:id
   ========================================================================== */
window.CCPublic = (() => {
  const { esc, money, date, icon, initials, tierBadge, TIERS } = CC;

  const minPrice = (c) => Math.min(...c.tiers.map((t) => t.askingPrice));
  const openSlots = (c) => c.tiers.reduce((n, t) => n + Math.max(0, t.capacity - t.slotsFilled), 0);

  /** Card used on Explore and on the homepage. */
  const card = (c) => `
    <a class="card opp-card" href="college.html?id=${esc(c._id)}" data-reveal>
      <div class="opp-card-head">
        <span class="avatar">${esc(initials(c.institutionName))}</span>
        <div style="min-width:0">
          <h3>${esc(c.institutionName)}</h3>
          <div class="meta-row">
            ${c.city ? `<span>${icon('pin', 14)} ${esc(c.city)}</span>` : ''}
            ${c.eventName ? `<span>${icon('calendar', 14)} ${esc(c.eventName)}</span>` : ''}
          </div>
        </div>
      </div>
      <p class="about">${esc(c.about || 'This college is looking for sponsors for its upcoming event. Open the page to see the full packages.')}</p>
      <div class="price-chips">
        ${c.tiers.map((t) => `<span class="price-chip"><i class="dot-${esc(t.phase)}"></i>${esc(TIERS[t.phase].label)} · ${money(t.askingPrice)}</span>`).join('')}
      </div>
      <div class="opp-card-foot">
        <span>From <strong>${money(minPrice(c))}</strong></span>
        <span class="muted">${openSlots(c)} slot${openSlots(c) === 1 ? '' : 's'} open →</span>
      </div>
    </a>`;

  const emptyCard = (title, text) =>
    `<div class="empty" style="grid-column:1/-1"><div class="icon-tile">${icon('search', 24)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;

  /* ---------- Explore page ---------- */
  const explore = async () => {
    const list = document.getElementById('ex-list');
    const count = document.getElementById('ex-count');
    const f = {
      q: document.getElementById('ex-search'),
      city: document.getElementById('ex-city'),
      tier: document.getElementById('ex-tier'),
      budget: document.getElementById('ex-budget')
    };
    let colleges = [];
    try {
      ({ colleges } = await CC.api('/api/public/colleges', { auth: false }));
    } catch (err) {
      list.innerHTML = emptyCard('Could not load opportunities', err.message);
      return;
    }
    [...new Set(colleges.map((c) => c.city).filter(Boolean))].sort().forEach((city) => {
      f.city.insertAdjacentHTML('beforeend', `<option>${esc(city)}</option>`);
    });

    const render = () => {
      const q = f.q.value.trim().toLowerCase();
      const budget = Number(f.budget.value) || Infinity;
      const rows = colleges.filter((c) =>
        (!q || [c.institutionName, c.eventName, c.city, c.about].some((v) => (v || '').toLowerCase().includes(q))) &&
        (!f.city.value || c.city === f.city.value) &&
        (!f.tier.value || c.tiers.some((t) => t.phase === f.tier.value)) &&
        minPrice(c) <= budget);
      count.textContent = `${rows.length} college${rows.length === 1 ? '' : 's'} looking for sponsors`;
      list.innerHTML = rows.length
        ? rows.map(card).join('')
        : colleges.length
          ? emptyCard('No matches', 'Try a different search or clear the filters.')
          : emptyCard('No open opportunities yet', 'New colleges join regularly. Check back soon.');
      CC.reveal();
    };
    Object.values(f).forEach((el) => el.addEventListener('input', render));
    render();
  };

  /* ---------- College profile page ---------- */
  const college = async () => {
    const id = new URLSearchParams(location.search).get('id');
    const hero = document.getElementById('cp-hero');
    const body = document.getElementById('cp-body');
    let data;
    try {
      data = await CC.api(`/api/public/colleges/${encodeURIComponent(id || '')}`, { auth: false });
    } catch {
      hero.innerHTML = '<div><h1>College not found</h1><p class="meta-row">This page may have been removed.</p></div>';
      body.innerHTML = `<div class="card center"><p>Browse other colleges looking for sponsors.</p><a class="btn btn-primary" href="explore.html">Explore opportunities</a></div>`;
      return;
    }
    const { college: c, sponsors } = data;
    document.title = `${c.institutionName} — Sponsorship opportunities | CampusConnect`;
    const s = CC.session.get();
    const isOwner = s?.role === 'institution' && s.id === c._id;

    hero.innerHTML = `
      <nav class="crumbs" aria-label="Breadcrumb"><a href="explore.html">Explore</a> / ${esc(c.institutionName)}</nav>
      <span class="avatar">${esc(initials(c.institutionName))}</span>
      <div style="flex:1;min-width:240px">
        <h1>${esc(c.institutionName)}</h1>
        <div class="meta-row">
          ${c.eventName ? `<span>${icon('calendar', 16)} ${esc(c.eventName)}</span>` : ''}
          ${c.city ? `<span>${icon('pin', 16)} ${esc(c.city)}</span>` : ''}
          ${c.website ? `<span>${icon('globe', 16)} <a href="${esc(c.website)}" target="_blank" rel="noopener nofollow">${esc(c.website.replace(/^https?:\/\//, ''))}</a></span>` : ''}
        </div>
      </div>
      <div class="hero-actions">
        <button type="button" class="btn btn-outline-light" data-share>${icon('share', 17)} Share</button>
        ${isOwner ? '<a class="btn btn-light" href="college-dashboard.html#settings">Edit page</a>' : ''}
      </div>`;

    const action = (t) => {
      if (t.isFull) return '<button type="button" class="btn btn-secondary btn-sm" disabled>Fully booked</button>';
      if (isOwner) return '<a class="btn btn-secondary btn-sm" href="college-dashboard.html#tiers">Manage tier</a>';
      if (s?.role === 'institution') return '<button type="button" class="btn btn-secondary btn-sm" disabled>Sponsors only</button>';
      return `<button type="button" class="btn btn-primary btn-sm" data-offer="${esc(t.phase)}">Make an offer</button>`;
    };

    body.innerHTML = `
      <div class="split" style="grid-template-columns:1fr 340px">
        <div class="grid" style="gap:1.5rem">
          <div class="card">
            <div class="card-head"><div><h2>About the event</h2></div></div>
            <p class="mb-0" style="white-space:pre-line">${esc(c.about || 'The organisers have not added a description yet.')}</p>
          </div>
          <div>
            <div class="card-head" style="margin-bottom:1rem"><div><h2>Sponsorship packages</h2><p>Asking prices set by the college. Sponsors can propose their own amount.</p></div></div>
            ${c.tiers.length ? `<div class="tier-grid">${c.tiers.map((t) => {
              const left = Math.max(0, t.capacity - t.slotsFilled);
              const pct = Math.min(100, Math.round((t.slotsFilled / t.capacity) * 100));
              return `<div class="tier-card is-${esc(t.phase)}">
                <div class="tier-card-top">${tierBadge(t.phase)}
                  ${t.isFull ? '<span class="status status-full">Fully booked</span>' : `<span class="small muted"><strong style="color:var(--ink-900)">${left}</strong> of ${t.capacity} left</span>`}</div>
                <div class="tier-price"><small>Asking price</small>${money(t.askingPrice)}</div>
                <div><p class="tier-perks-label">Sponsor gets</p><p class="tier-perks">${esc(t.perks || 'Perks shared on request.')}</p></div>
                <div class="slot-bar ${t.isFull ? 'is-full' : ''}" aria-hidden="true"><span style="width:${pct}%"></span></div>
                <p class="small muted mb-0">Offers close: ${esc(date(t.expiresAt))}</p>
                <div class="tier-card-actions">${action(t)}</div>
              </div>`;
            }).join('')}</div>` : '<div class="empty"><h3>No open packages right now</h3><p>Check back later.</p></div>'}
          </div>
        </div>
        <aside class="grid sticky" style="gap:1.5rem">
          <div class="card">
            <h3>Confirmed sponsors</h3>
            ${sponsors.length
              ? `<div class="sponsor-list" style="margin-top:1rem">${sponsors.map((sp) => `
                  <div class="sponsor-item"><span class="avatar">${esc(initials(sp.name))}</span>
                  <div style="flex:1;min-width:0"><b>${esc(sp.name)}</b><small>${esc(sp.industry || 'Sponsor')}</small></div>${tierBadge(sp.tier)}</div>`).join('')}</div>`
              : '<p class="muted small mb-0" style="margin-top:.5rem">No sponsors confirmed yet. Be the first!</p>'}
          </div>
          <div class="card" style="background:var(--brand-50);border-color:var(--brand-100)">
            <h3>How sponsoring works</h3>
            <ol class="small" style="padding-left:1.1rem;margin:.75rem 0 0;display:grid;gap:.4rem;color:var(--ink-600)">
              <li>Pick a package and click <strong>Make an offer</strong>.</li>
              <li>Propose your amount and add a note.</li>
              <li>The college accepts or declines, and you're notified instantly.</li>
              <li>Once accepted, you both get each other's contact details.</li>
            </ol>
          </div>
        </aside>
      </div>`;

    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-offer]');
      if (!b) return;
      const key = `${c._id}:${b.dataset.offer}`;
      if (s?.role === 'vendor') {
        window.location.href = `sponsor-dashboard.html?offer=${encodeURIComponent(key)}`;
      } else {
        sessionStorage.setItem('cc_pending_offer', key);
        window.location.href = 'signin.html?role=sponsor&next=sponsor-dashboard.html';
      }
    });

    hero.querySelector('[data-share]').addEventListener('click', async () => {
      const url = location.href;
      try {
        if (navigator.share) await navigator.share({ title: c.institutionName, url });
        else { await navigator.clipboard.writeText(url); CC.toast('Link copied to clipboard.'); }
      } catch { /* cancelled */ }
    });
  };

  /* ---------- Homepage preview ---------- */
  const homePreview = async (el) => {
    try {
      const { colleges } = await CC.api('/api/public/colleges', { auth: false });
      el.innerHTML = colleges.length
        ? colleges.slice(0, 3).map(card).join('')
        : emptyCard('Be the first college on CampusConnect', 'Register your college and publish your sponsorship tiers.');
      CC.reveal();
    } catch {
      el.closest('section').hidden = true;
    }
  };

  return { explore, college, homePreview };
})();
