/* ==========================================================================
   Sponsor dashboard
   Data: GET /api/vendors/me | tiers | quotes ; POST/DELETE /api/vendors/quotes
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  const session = CC.requireRole('vendor');
  if (!session) return;

  const { esc, money, date, relative, tierBadge, statusBadge, icon, initials, TIERS } = CC;
  const $ = (sel) => document.querySelector(sel);
  const state = { institutions: [], quotes: [], search: '', tier: 'all', sort: 'name', filter: 'all', target: null };

  /* ---------- Tabs ---------- */
  const showTab = (name) => {
    document.querySelectorAll('[data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
    document.querySelectorAll('.tab-panel').forEach((p) => { p.hidden = p.id !== `panel-${name}`; });
    history.replaceState(null, '', `#${name}`);
  };
  document.querySelectorAll('[data-tab]').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));
  const TABS = ['browse', 'offers', 'settings'];
  const fromHash = () => { const h = location.hash.slice(1); showTab(TABS.includes(h) ? h : 'browse'); };
  fromHash();
  window.addEventListener('hashchange', fromHash);
  window.addEventListener('cc:refresh', () => load());
  CCSettings.init({ base: '/api/vendors', onSaved: (u) => { $('#dash-title').textContent = `Welcome, ${u.businessName}`; renderMeta(u); } });

  if (new URLSearchParams(location.search).get('welcome')) {
    $('#welcome').hidden = false;
    history.replaceState(null, '', location.pathname + location.hash);
  }

  /* ---------- Header ---------- */
  $('#dash-title').textContent = `Welcome, ${session.name}`;
  const renderMeta = (user) => {
    const bits = [];
    if (user.industry) bits.push(`<span>${icon('briefcase', 15)} ${esc(user.industry)}</span>`);
    bits.push(`<span>${icon('user', 15)} ${esc(user.contactName)}</span>`);
    if (user.companyUrl) bits.push(`<span>${icon('globe', 15)} ${esc(user.companyUrl.replace(/^https?:\/\//, ''))}</span>`);
    $('#dash-meta').innerHTML = bits.join('');
  };
  CC.api('/api/vendors/me').then(({ user }) => renderMeta(user)).catch(() => {});

  const emptyState = (iconName, title, text, action = '') =>
    `<div class="empty"><div class="icon-tile">${icon(iconName, 24)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;

  /* ---------- KPIs ---------- */
  const renderKpis = () => {
    const accepted = state.quotes.filter((q) => q.status === 'accepted');
    const pending = state.quotes.filter((q) => q.status === 'pending');
    const open = state.institutions.reduce((n, i) => n + i.tiers.filter((t) => !t.isFull).length, 0);
    $('[data-kpi="accepted"]').textContent = accepted.length;
    $('[data-kpi="acceptedValue"]').textContent = `Worth ${money(accepted.reduce((s, q) => s + q.vendorAmount, 0))}`;
    $('[data-kpi="pending"]').textContent = pending.length;
    $('[data-kpi="pendingValue"]').textContent = `Worth ${money(pending.reduce((s, q) => s + q.vendorAmount, 0))}`;
    $('[data-kpi="total"]').textContent = state.quotes.length;
    $('[data-kpi="opps"]').textContent = open;
    $('[data-count="opps"]').textContent = state.institutions.length;
    $('[data-count="offers"]').textContent = state.quotes.length;
  };

  /* ---------- Browse ---------- */
  const tierAction = (inst, t) => {
    if (t.myQuoteStatus === 'accepted') return '<button type="button" class="btn btn-success btn-sm" disabled>You are a sponsor ✓</button>';
    if (t.myQuoteStatus === 'pending') return '<button type="button" class="btn btn-secondary btn-sm" disabled>Offer sent · awaiting reply</button>';
    if (t.isFull) return '<button type="button" class="btn btn-secondary btn-sm" disabled>Fully booked</button>';
    return `<button type="button" class="btn btn-primary btn-sm" data-offer="${esc(inst._id)}" data-phase="${esc(t.phase)}">Make an offer</button>`;
  };

  const renderBrowse = () => {
    const q = state.search.toLowerCase();
    let list = state.institutions
      .filter((i) => !q || [i.institutionName, i.eventName, i.city].some((v) => (v || '').toLowerCase().includes(q)))
      .map((i) => ({ ...i, tiers: i.tiers.filter((t) => state.tier === 'all' || t.phase === state.tier) }))
      .filter((i) => i.tiers.length);

    const minPrice = (i) => Math.min(...i.tiers.map((t) => t.askingPrice));
    if (state.sort === 'name') list.sort((a, b) => a.institutionName.localeCompare(b.institutionName));
    if (state.sort === 'price-asc') list.sort((a, b) => minPrice(a) - minPrice(b));
    if (state.sort === 'price-desc') list.sort((a, b) => minPrice(b) - minPrice(a));

    if (!state.institutions.length) {
      $('#opportunities').innerHTML = emptyState('building', 'No open opportunities right now',
        'No college is currently looking for sponsors. Check back soon, since new tiers are published regularly.');
      return;
    }
    if (!list.length) {
      $('#opportunities').innerHTML = emptyState('search', 'No matches', 'Try a different search term or tier filter.');
      return;
    }

    $('#opportunities').innerHTML = list.map((inst) => `
      <article class="opportunity">
        <header class="opportunity-head">
          <span class="avatar">${esc(initials(inst.institutionName))}</span>
          <div style="flex:1;min-width:200px">
            <h3>${esc(inst.institutionName)}</h3>
            <div class="meta-row">
              ${inst.eventName ? `<span>${icon('calendar', 15)} ${esc(inst.eventName)}</span>` : ''}
              ${inst.city ? `<span>${icon('pin', 15)} ${esc(inst.city)}</span>` : ''}
              <span>${icon('user', 15)} Coordinator: ${esc(inst.contactName)}</span>
            </div>
          </div>
        </header>
        <div class="tier-grid">
          ${inst.tiers.map((t) => {
            const left = Math.max(0, t.capacity - t.slotsFilled);
            const pct = Math.min(100, Math.round((t.slotsFilled / t.capacity) * 100));
            return `<div class="tier-card is-${esc(t.phase)}">
              <div class="tier-card-top">${tierBadge(t.phase)}
                ${t.isFull ? '<span class="status status-full">Fully booked</span>' : `<span class="small muted"><strong style="color:var(--ink-900)">${left}</strong> of ${t.capacity} slot${t.capacity === 1 ? '' : 's'} left</span>`}
              </div>
              <div class="tier-price"><small>Asking price</small>${money(t.askingPrice)}</div>
              <div><p class="tier-perks-label">Sponsor gets</p><p class="tier-perks">${esc(t.perks || 'Perks shared on request.')}</p></div>
              <div class="slot-bar ${t.isFull ? 'is-full' : ''}" aria-hidden="true"><span style="width:${pct}%"></span></div>
              <p class="small muted mb-0">${icon('clock', 14).replace('<svg', '<svg style="display:inline;vertical-align:-2px"')} Offers close: ${esc(date(t.expiresAt))}</p>
              <div class="tier-card-actions">${tierAction(inst, t)}</div>
            </div>`;
          }).join('')}
        </div>
      </article>`).join('');
  };

  $('#opp-search').addEventListener('input', (e) => { state.search = e.target.value.trim(); renderBrowse(); });
  $('#opp-sort').addEventListener('change', (e) => { state.sort = e.target.value; renderBrowse(); });
  document.querySelectorAll('[data-tier-filter]').forEach((chip) => chip.addEventListener('click', () => {
    state.tier = chip.dataset.tierFilter;
    document.querySelectorAll('[data-tier-filter]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    renderBrowse();
  }));

  /* ---------- Offer modal ---------- */
  const modal = $('#offer-modal');
  const offerForm = $('#offer-form');

  const openOffer = (instId, phase) => {
    const inst = state.institutions.find((i) => i._id === instId);
    const tier = inst?.tiers.find((t) => t.phase === phase);
    if (!tier) return;
    state.target = { inst, tier };
    offerForm.reset();
    CC.showAlert($('#offer-alert'), '');
    $('#offer-title').textContent = `Offer for ${TIERS[phase].label} tier`;
    $('#offer-sub').textContent = inst.eventName ? `${inst.institutionName} · ${inst.eventName}` : inst.institutionName;
    $('#offer-summary').innerHTML = `
      <div><dt>College</dt><dd>${esc(inst.institutionName)}</dd></div>
      <div><dt>Tier</dt><dd>${tierBadge(phase)}</dd></div>
      <div><dt>Asking price</dt><dd>${money(tier.askingPrice)}</dd></div>
      <div><dt>Slots left</dt><dd>${Math.max(0, tier.capacity - tier.slotsFilled)} of ${tier.capacity}</dd></div>
      ${tier.perks ? `<div style="display:block"><dt style="margin-bottom:.2rem">Sponsor gets</dt><dd style="text-align:left;font-weight:500">${esc(tier.perks)}</dd></div>` : ''}`;
    offerForm.vendorAmount.value = tier.askingPrice || '';
    updateHint();
    modal.showModal();
    offerForm.vendorAmount.select();
  };

  const updateHint = () => {
    const v = Number(offerForm.vendorAmount.value);
    const ask = state.target?.tier.askingPrice || 0;
    let text = v > 0 ? `You are offering ${money(v)}.` : 'Enter the amount you want to sponsor.';
    if (v > 0 && ask) {
      const pct = Math.round(((v - ask) / ask) * 100);
      text += pct === 0 ? ' This matches the asking price.' : pct > 0 ? ` That's ${pct}% above the asking price.` : ` That's ${Math.abs(pct)}% below the asking price; the college may decline.`;
    }
    $('#o-amount-hint').textContent = text;
  };
  offerForm.vendorAmount.addEventListener('input', updateHint);

  modal.addEventListener('click', (e) => {
    if (e.target === modal || e.target.closest('[data-close]')) modal.close();
  });

  $('#opportunities').addEventListener('click', (e) => {
    const b = e.target.closest('[data-offer]');
    if (b) openOffer(b.dataset.offer, b.dataset.phase);
  });

  offerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = $('#offer-alert');
    const amount = Number(offerForm.vendorAmount.value);
    if (!(amount > 0)) {
      CC.showAlert(alertBox, 'Please enter an offer amount greater than ₹0.');
      offerForm.vendorAmount.focus();
      return;
    }
    const { inst, tier } = state.target;
    const btn = $('#offer-submit');
    CC.setBusy(btn, true, 'Sending…');
    try {
      await CC.api('/api/vendors/quotes', {
        method: 'POST',
        body: { institutionId: inst._id, tierPhase: tier.phase, vendorAmount: amount, notes: offerForm.notes.value.trim() }
      });
      modal.close();
      CC.toast(`Offer of ${money(amount)} sent to ${inst.institutionName}.`);
      await load();
    } catch (err) {
      CC.showAlert(alertBox, err.message);
    } finally {
      CC.setBusy(btn, false);
    }
  });

  /* ---------- My offers ---------- */
  const renderOffers = () => {
    const rows = state.quotes.filter((q) => state.filter === 'all' || q.status === state.filter);
    if (!state.quotes.length) {
      $('#offers-table').innerHTML = emptyState('inbox', "You haven't sent any offers yet",
        'Browse open opportunities and send your first offer to a college.',
        '<button type="button" class="btn btn-primary" data-goto="browse">Browse opportunities</button>');
      return;
    }
    if (!rows.length) {
      $('#offers-table').innerHTML = emptyState('search', 'No offers with this status', 'Choose a different filter.');
      return;
    }
    $('#offers-table').innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr><th>College</th><th>Tier</th><th class="num">Your offer</th><th class="num">Asking price</th><th>Sent</th><th>Status</th><th>College contact</th><th class="num">Actions</th></tr></thead>
      <tbody>${rows.map((q) => {
        const i = q.institution || {};
        const contact = q.status === 'accepted'
          ? `<span class="cell-main" style="font-weight:500">${esc(i.contactName || '—')}</span>
             ${i.email ? `<a class="cell-sub" href="mailto:${esc(i.email)}">${esc(i.email)}</a>` : ''}
             ${i.phone ? `<a class="cell-sub" href="tel:${esc(i.phone)}">${esc(i.phone)}</a>` : ''}`
          : '<span class="cell-sub">Shown after acceptance</span>';
        return `<tr>
          <td><span class="cell-main">${esc(i.institutionName || 'College')}</span>
            <span class="cell-sub">${esc([i.eventName, i.city].filter(Boolean).join(' · '))}</span>
            ${q.notes ? `<span class="note">Your note: “${esc(q.notes)}”</span>` : ''}</td>
          <td>${tierBadge(q.tierPhase)}</td>
          <td class="num cell-main">${money(q.vendorAmount)}</td>
          <td class="num">${money(q.institutionExpectation)}</td>
          <td><span title="${esc(date(q.createdAt))}">${esc(relative(q.createdAt))}</span></td>
          <td>${statusBadge(q.status)}</td>
          <td>${contact}</td>
          <td><div class="table-actions">${q.status === 'pending'
            ? `<button type="button" class="btn btn-danger btn-sm" data-withdraw="${q._id}">Withdraw</button>`
            : '<span class="cell-sub">—</span>'}</div></td>
        </tr>`;
      }).join('')}</tbody></table></div>`;
  };

  document.querySelectorAll('[data-filter]').forEach((chip) => chip.addEventListener('click', () => {
    state.filter = chip.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    renderOffers();
  }));

  $('#offers-table').addEventListener('click', async (e) => {
    if (e.target.closest('[data-goto]')) return showTab('browse');
    const btn = e.target.closest('[data-withdraw]');
    if (!btn) return;
    const ok = await CC.confirmDialog({
      title: 'Withdraw this offer?',
      message: 'The college will no longer see this offer. You can send a new offer for the same tier afterwards.',
      confirmText: 'Withdraw offer',
      danger: true
    });
    if (!ok) return;
    CC.setBusy(btn, true, '…');
    try {
      await CC.api(`/api/vendors/quotes/${btn.dataset.withdraw}`, { method: 'DELETE' });
      CC.toast('Offer withdrawn.');
      await load();
    } catch (err) {
      CC.toast(err.message, 'error');
      CC.setBusy(btn, false);
    }
  });

  /* ---------- Analytics ---------- */
  const renderCharts = () => {
    const { columnChart, barChart, weekly, TIER_COLORS, compactInr } = CCCharts;
    columnChart($('#chart-weekly'), weekly(state.quotes), {
      label: 'Offers sent per week, last 8 weeks',
      format: (v) => String(Math.round(v)),
      integer: true,
      emptyText: 'Send your first offer to start tracking activity.',
      tableHeaders: ['Week starting', 'Offers sent'],
      tip: (d) => `<b>${d.value} offer${d.value === 1 ? '' : 's'}</b>Week of ${esc(d.label)}`
    });
    barChart($('#chart-tiers'), ['platinum', 'gold', 'silver'].map((p) => {
      const acc = state.quotes.filter((q) => q.status === 'accepted' && q.tierPhase === p);
      return { label: TIERS[p].label, value: acc.reduce((s, q) => s + q.vendorAmount, 0), color: TIER_COLORS[p], sub: `${acc.length} deal${acc.length === 1 ? '' : 's'}` };
    }), {
      label: 'Committed amount by tier',
      format: compactInr,
      emptyText: 'Accepted offers will show here.',
      tableHeaders: ['Tier', 'Committed'],
      tip: (d) => `<b>${money(d.value)}</b>${esc(d.label)} · ${esc(d.sub)}`
    });
  };

  /* Open the offer form when arriving from a public college page: ?offer=<collegeId>:<tier> */
  let deepLinkDone = false;
  const openDeepLink = () => {
    if (deepLinkDone) return;
    deepLinkDone = true;
    const p = new URLSearchParams(location.search).get('offer') || sessionStorage.getItem('cc_pending_offer');
    sessionStorage.removeItem('cc_pending_offer');
    if (!p) return;
    history.replaceState(null, '', location.pathname + location.hash);
    const [id, phase] = p.split(':');
    const inst = state.institutions.find((i) => i._id === id);
    const tier = inst?.tiers.find((t) => t.phase === phase);
    if (!tier) return CC.toast('That tier is no longer open for offers.', 'info');
    if (tier.myQuoteStatus) return CC.toast('You already have an offer for this tier. See My offers.', 'info');
    if (tier.isFull) return CC.toast('That tier is fully booked.', 'info');
    showTab('browse');
    openOffer(id, phase);
  };

  /* ---------- Load ---------- */
  async function load() {
    try {
      const [t, q] = await Promise.all([CC.api('/api/vendors/tiers'), CC.api('/api/vendors/quotes')]);
      state.institutions = t.institutions;
      state.quotes = q.quotes;
      renderKpis();
      renderBrowse();
      renderOffers();
      renderCharts();
      openDeepLink();
    } catch (err) {
      CC.toast(err.message, 'error');
    }
  }
  load();
});
