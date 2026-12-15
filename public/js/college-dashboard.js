/* ==========================================================================
   College dashboard
   Data: GET /api/institutions/me | tiers | quotes
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  const session = CC.requireRole('institution');
  if (!session) return;

  const { esc, money, date, relative, tierBadge, statusBadge, icon, TIERS } = CC;
  const $ = (sel) => document.querySelector(sel);
  const state = { tiers: [], quotes: [], filter: 'all', search: '', editing: null };

  /* ---------- Tabs ---------- */
  const showTab = (name) => {
    document.querySelectorAll('[data-tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
    document.querySelectorAll('.tab-panel').forEach((p) => { p.hidden = p.id !== `panel-${name}`; });
    history.replaceState(null, '', `#${name}`);
  };
  document.querySelectorAll('[data-tab]').forEach((t) => t.addEventListener('click', () => showTab(t.dataset.tab)));
  document.querySelectorAll('[data-goto-tab]').forEach((b) => b.addEventListener('click', () => {
    showTab(b.dataset.gotoTab);
    if (b.hasAttribute('data-new-tier')) { resetTierForm(); $('#t-price').focus(); }
  }));
  const TABS = ['overview', 'tiers', 'offers', 'settings'];
  const fromHash = () => { const h = location.hash.slice(1); showTab(TABS.includes(h) ? h : 'overview'); };
  fromHash();
  window.addEventListener('hashchange', fromHash);
  window.addEventListener('cc:refresh', () => load());

  $('#public-link').href = `college.html?id=${encodeURIComponent(session.id)}`;
  CCSettings.init({ base: '/api/institutions', onSaved: (u) => { $('#dash-title').textContent = `Welcome, ${u.institutionName}`; renderMeta(u); } });

  if (new URLSearchParams(location.search).get('welcome')) {
    $('#welcome').hidden = false;
    history.replaceState(null, '', location.pathname + location.hash);
  }

  /* ---------- Header ---------- */
  $('#dash-title').textContent = `Welcome, ${session.name}`;
  const renderMeta = (user) => {
    const bits = [];
    if (user.eventName) bits.push(`<span>${icon('calendar', 15)} ${esc(user.eventName)}</span>`);
    if (user.city) bits.push(`<span>${icon('pin', 15)} ${esc(user.city)}</span>`);
    bits.push(`<span>${icon('user', 15)} ${esc(user.contactName)}</span>`);
    $('#dash-meta').innerHTML = bits.join('');
  };
  CC.api('/api/institutions/me').then(({ user }) => renderMeta(user)).catch(() => {});

  /* ---------- Helpers ---------- */
  const tierFor = (phase) => state.tiers.find((t) => t.phase === phase);
  const diffLabel = (offer, ask) => {
    if (!ask) return '';
    const pct = Math.round(((offer - ask) / ask) * 100);
    if (pct === 0) return '<span class="diff up">Matches asking price</span>';
    return pct > 0
      ? `<span class="diff up">${pct}% above ask</span>`
      : `<span class="diff down">${Math.abs(pct)}% below ask</span>`;
  };
  const emptyState = (iconName, title, text, action = '') =>
    `<div class="empty"><div class="icon-tile">${icon(iconName, 24)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${action}</div>`;

  /* ---------- KPIs & counts ---------- */
  const renderKpis = () => {
    const accepted = state.quotes.filter((q) => q.status === 'accepted');
    const pending = state.quotes.filter((q) => q.status === 'pending');
    const live = state.tiers.filter((t) => !t.isExpired);
    const openSlots = live.reduce((n, t) => n + Math.max(0, t.capacity - t.slotsFilled), 0);
    const totalSlots = live.reduce((n, t) => n + t.capacity, 0);

    $('[data-kpi="raised"]').textContent = money(accepted.reduce((s, q) => s + q.vendorAmount, 0));
    $('[data-kpi="pending"]').textContent = pending.length;
    $('[data-kpi="pendingValue"]').textContent = `Worth ${money(pending.reduce((s, q) => s + q.vendorAmount, 0))}`;
    $('[data-kpi="slots"]').textContent = openSlots;
    $('[data-kpi="slotsSub"]').textContent = `of ${totalSlots} total slot${totalSlots === 1 ? '' : 's'}`;
    $('[data-kpi="tiers"]').textContent = live.length;
    $('[data-count="tiers"]').textContent = state.tiers.length;
    $('[data-count="pending"]').textContent = pending.length;
  };

  /* ---------- Overview ---------- */
  const renderOverview = () => {
    const recent = state.quotes.slice(0, 5);
    $('#recent-offers').innerHTML = recent.length
      ? `<div class="table-wrap"><table class="table"><thead><tr><th>Sponsor</th><th>Tier</th><th class="num">Offer</th><th>Status</th></tr></thead><tbody>
          ${recent.map((q) => `<tr>
            <td><span class="cell-main">${esc(q.vendor?.businessName || 'Sponsor')}</span><span class="cell-sub">${esc(relative(q.createdAt))}</span></td>
            <td>${tierBadge(q.tierPhase)}</td>
            <td class="num"><span class="cell-main">${money(q.vendorAmount)}</span>${diffLabel(q.vendorAmount, q.institutionExpectation)}</td>
            <td>${statusBadge(q.status)}</td></tr>`).join('')}
        </tbody></table></div>`
      : emptyState('inbox', 'No offers yet', state.tiers.length
        ? 'Sponsors can now see your tiers. New offers will appear here.'
        : 'Publish your first sponsorship tier so sponsors can start sending offers.');

    $('#tier-status').innerHTML = state.tiers.length
      ? `<div class="grid" style="gap:1rem">${state.tiers.map((t) => {
          const pct = Math.min(100, Math.round((t.slotsFilled / t.capacity) * 100));
          return `<div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem">
              ${tierBadge(t.phase)}
              <span class="small"><strong>${t.slotsFilled}</strong> of ${t.capacity} slot${t.capacity === 1 ? '' : 's'} filled</span>
            </div>
            <div class="slot-bar ${t.isFull ? 'is-full' : ''}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(TIERS[t.phase].label)} slots filled"><span style="width:${pct}%"></span></div>
          </div>`;
        }).join('')}</div>`
      : emptyState('layers', 'No tiers yet', 'Add Platinum, Gold or Silver tiers to start.');
  };

  /* ---------- Tiers ---------- */
  const renderTiers = () => {
    if (!state.tiers.length) {
      $('#tier-list').innerHTML = emptyState('layers', 'No sponsorship tiers published',
        'Use the form to publish your first tier. Most colleges start with Gold and Silver.');
      return;
    }
    $('#tier-list').innerHTML = state.tiers.map((t) => {
      const pct = Math.min(100, Math.round((t.slotsFilled / t.capacity) * 100));
      const flag = t.isExpired
        ? '<span class="status status-closed">Closed</span>'
        : t.isFull ? '<span class="status status-full">Fully booked</span>' : '<span class="status status-accepted">Live</span>';
      return `<article class="tier-card is-${esc(t.phase)}">
        <div class="tier-card-top">${tierBadge(t.phase)}${flag}</div>
        <div class="tier-price"><small>Asking price</small>${money(t.askingPrice)}</div>
        <div><p class="tier-perks-label">Sponsor gets</p><p class="tier-perks">${esc(t.perks || 'No perks listed yet. Add some to attract more offers.')}</p></div>
        <dl class="tier-meta">
          <div><dt>Slots filled</dt><dd>${t.slotsFilled} / ${t.capacity}</dd><div class="slot-bar ${t.isFull ? 'is-full' : ''}"><span style="width:${pct}%"></span></div></div>
          <div><dt>Offers close</dt><dd>${esc(date(t.expiresAt))}</dd></div>
        </dl>
        <div class="tier-card-actions">
          <button type="button" class="btn btn-secondary btn-sm" data-edit-tier="${esc(t.phase)}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-delete-tier="${esc(t.phase)}">Remove</button>
        </div>
      </article>`;
    }).join('');
  };

  const form = $('#tier-form');
  const phaseHint = () => {
    const t = tierFor(form.phase.value);
    $('#t-phase-hint').textContent = t && state.editing !== t.phase
      ? `You already have a ${TIERS[t.phase].label} tier. Publishing will replace it.`
      : 'You can publish one of each tier.';
  };
  const priceWords = () => {
    const v = Number(form.askingPrice.value);
    $('#t-price-words').textContent = v > 0 ? `Sponsors will see: ${money(v)}` : '';
  };
  form.phase.addEventListener('change', phaseHint);
  form.askingPrice.addEventListener('input', priceWords);

  const resetTierForm = () => {
    state.editing = null;
    form.reset();
    form.phase.disabled = false;
    $('#tier-form-title').textContent = 'Add a sponsorship tier';
    $('#tier-submit').textContent = 'Publish tier';
    $('#tier-reset').hidden = true;
    CC.showAlert($('#tier-alert'), '');
    const free = ['platinum', 'gold', 'silver'].find((p) => !tierFor(p));
    if (free) form.phase.value = free;
    phaseHint();
    priceWords();
  };
  $('#tier-reset').addEventListener('click', resetTierForm);

  const editTier = (phase) => {
    const t = tierFor(phase);
    if (!t) return;
    state.editing = phase;
    form.phase.value = t.phase;
    form.phase.disabled = true;
    form.askingPrice.value = t.askingPrice;
    form.capacity.value = t.capacity;
    form.perks.value = t.perks || '';
    form.expiresAt.value = t.expiresAt ? new Date(t.expiresAt).toISOString().slice(0, 10) : '';
    $('#tier-form-title').textContent = `Edit ${TIERS[phase].label} tier`;
    $('#tier-submit').textContent = 'Save changes';
    $('#tier-reset').hidden = false;
    phaseHint();
    priceWords();
    form.askingPrice.focus();
    form.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const alertBox = $('#tier-alert');
    CC.showAlert(alertBox, '');
    const price = Number(form.askingPrice.value);
    const cap = Number(form.capacity.value);
    if (form.askingPrice.value === '' || price < 0) return CC.showAlert(alertBox, 'Please enter the asking price in rupees.');
    if (!Number.isInteger(cap) || cap < 1) return CC.showAlert(alertBox, 'Sponsor slots must be a whole number of 1 or more.');
    const filled = tierFor(form.phase.value)?.slotsFilled || 0;
    if (cap < filled) return CC.showAlert(alertBox, `You have already accepted ${filled} sponsor(s) for this tier, so slots cannot be lower than ${filled}.`);

    const body = {
      phase: form.phase.value,
      askingPrice: price,
      capacity: cap,
      perks: form.perks.value.trim(),
      expiresAt: form.expiresAt.value || undefined
    };
    const btn = $('#tier-submit');
    CC.setBusy(btn, true, 'Saving…');
    try {
      const res = await CC.api('/api/institutions/tiers', { method: 'POST', body });
      state.tiers = res.tiers;
      CC.toast(`${TIERS[body.phase].label} tier ${res.updated ? 'updated' : 'published'}. Sponsors can see it now.`);
      CC.setBusy(btn, false);
      resetTierForm();
      renderAll();
    } catch (err) {
      CC.showAlert(alertBox, err.message);
      CC.setBusy(btn, false);
    }
  });

  $('#tier-list').addEventListener('click', async (e) => {
    const edit = e.target.closest('[data-edit-tier]');
    if (edit) return editTier(edit.dataset.editTier);
    const del = e.target.closest('[data-delete-tier]');
    if (!del) return;
    const phase = del.dataset.deleteTier;
    const ok = await CC.confirmDialog({
      title: `Remove ${TIERS[phase].label} tier?`,
      message: 'Sponsors will no longer see this tier or be able to send offers for it. Offers you have already received stay in your list.',
      confirmText: 'Remove tier',
      danger: true
    });
    if (!ok) return;
    try {
      const res = await CC.api(`/api/institutions/tiers/${phase}`, { method: 'DELETE' });
      state.tiers = res.tiers;
      if (state.editing === phase) resetTierForm();
      CC.toast(`${TIERS[phase].label} tier removed.`);
      renderAll();
    } catch (err) {
      CC.toast(err.message, 'error');
    }
  });

  /* ---------- Offers ---------- */
  const renderOffers = () => {
    const q = state.search.toLowerCase();
    const rows = state.quotes.filter((o) =>
      (state.filter === 'all' || o.status === state.filter) &&
      (!q || [o.vendor?.businessName, o.vendor?.contactName, o.vendor?.email].some((v) => (v || '').toLowerCase().includes(q))));

    if (!state.quotes.length) {
      $('#offers-table').innerHTML = emptyState('inbox', 'No offers received yet',
        'When sponsors send offers for your tiers, they will appear here with their contact details.');
      return;
    }
    if (!rows.length) {
      $('#offers-table').innerHTML = emptyState('search', 'No matching offers', 'Try a different filter or search term.');
      return;
    }

    $('#offers-table').innerHTML = `<div class="table-wrap"><table class="table">
      <thead><tr>
        <th>Sponsor</th><th>Contact</th><th>Tier</th><th class="num">Their offer</th><th class="num">Your ask</th><th>Received</th><th>Status</th><th class="num">Actions</th>
      </tr></thead>
      <tbody>${rows.map((o) => {
        const v = o.vendor || {};
        const actions = o.status === 'pending'
          ? `<button type="button" class="btn btn-success btn-sm" data-status="accepted" data-id="${o._id}">Accept</button>
             <button type="button" class="btn btn-danger btn-sm" data-status="rejected" data-id="${o._id}">Decline</button>`
          : `<button type="button" class="btn btn-ghost btn-sm" data-status="pending" data-id="${o._id}">Undo</button>`;
        return `<tr>
          <td><span class="cell-main">${esc(v.businessName || 'Sponsor')}</span>
            ${v.industry ? `<span class="cell-sub">${esc(v.industry)}</span>` : ''}
            ${o.notes ? `<span class="note">“${esc(o.notes)}”</span>` : ''}</td>
          <td><span class="cell-main" style="font-weight:500">${esc(v.contactName || '—')}</span>
            ${v.email ? `<a class="cell-sub" href="mailto:${esc(v.email)}">${esc(v.email)}</a>` : ''}
            ${v.phone ? `<a class="cell-sub" href="tel:${esc(v.phone)}">${esc(v.phone)}</a>` : ''}</td>
          <td>${tierBadge(o.tierPhase)}</td>
          <td class="num"><span class="cell-main">${money(o.vendorAmount)}</span>${diffLabel(o.vendorAmount, o.institutionExpectation)}</td>
          <td class="num">${money(o.institutionExpectation)}</td>
          <td><span title="${esc(date(o.createdAt))}">${esc(relative(o.createdAt))}</span></td>
          <td>${statusBadge(o.status)}</td>
          <td><div class="table-actions">${actions}</div></td>
        </tr>`;
      }).join('')}</tbody></table></div>`;
  };

  document.querySelectorAll('[data-filter]').forEach((chip) => chip.addEventListener('click', () => {
    state.filter = chip.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    renderOffers();
  }));
  $('#offer-search').addEventListener('input', (e) => { state.search = e.target.value.trim(); renderOffers(); });

  $('#offers-table').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-status]');
    if (!btn) return;
    const quote = state.quotes.find((q) => q._id === btn.dataset.id);
    const status = btn.dataset.status;
    const name = quote?.vendor?.businessName || 'this sponsor';

    if (status === 'accepted') {
      const ok = await CC.confirmDialog({
        title: 'Accept this offer?',
        message: `${name} will become a ${TIERS[quote.tierPhase].label} sponsor for ${money(quote.vendorAmount)}. This fills one sponsor slot.`,
        confirmText: 'Accept offer'
      });
      if (!ok) return;
    } else if (status === 'rejected') {
      const ok = await CC.confirmDialog({
        title: 'Decline this offer?',
        message: `${name} will see that their offer was declined.`,
        confirmText: 'Decline offer',
        danger: true
      });
      if (!ok) return;
    }

    CC.setBusy(btn, true, '…');
    try {
      await CC.api(`/api/institutions/quotes/${btn.dataset.id}/status`, { method: 'PATCH', body: { status } });
      CC.toast(status === 'accepted' ? `Offer from ${name} accepted.` : status === 'rejected' ? `Offer from ${name} declined.` : 'Offer moved back to awaiting decision.');
      await load();
    } catch (err) {
      CC.toast(err.message, 'error');
      CC.setBusy(btn, false);
    }
  });

  /* ---------- Load ---------- */
  /* ---------- Analytics ---------- */
  const renderCharts = () => {
    const { columnChart, barChart, weekly, TIER_COLORS, compactInr } = CCCharts;
    columnChart($('#chart-weekly'), weekly(state.quotes), {
      label: 'Offers received per week, last 8 weeks',
      format: (v) => String(Math.round(v)),
      integer: true,
      emptyText: 'No offers yet. This chart fills in as sponsors send offers.',
      tableHeaders: ['Week starting', 'Offers'],
      tip: (d) => `<b>${d.value} offer${d.value === 1 ? '' : 's'}</b>Week of ${CC.esc(d.label)}`
    });
    const byTier = ['platinum', 'gold', 'silver'].map((p) => {
      const acc = state.quotes.filter((q) => q.status === 'accepted' && q.tierPhase === p);
      return { label: TIERS[p].label, value: acc.reduce((s, q) => s + q.vendorAmount, 0), color: TIER_COLORS[p], sub: `${acc.length} sponsor${acc.length === 1 ? '' : 's'}` };
    });
    barChart($('#chart-tiers'), byTier, {
      label: 'Confirmed sponsorship by tier',
      format: compactInr,
      emptyText: 'Accept an offer to see confirmed amounts here.',
      tableHeaders: ['Tier', 'Confirmed'],
      tip: (d) => `<b>${money(d.value)}</b>${CC.esc(d.label)} · ${CC.esc(d.sub)}`
    });
    const decided = state.quotes.filter((q) => q.status !== 'pending');
    const accepted = decided.filter((q) => q.status === 'accepted').length;
    const rate = decided.length ? Math.round((accepted / decided.length) * 100) : 0;
    $('#accept-ring').style.setProperty('--p', rate);
    $('#accept-ring').setAttribute('aria-label', `Acceptance rate ${rate}%`);
    $('#accept-rate').textContent = decided.length ? `${rate}%` : '—';
    $('#accept-sub').textContent = decided.length
      ? `${accepted} accepted of ${decided.length} decided`
      : 'No decisions yet';
  };

  const renderAll = () => { renderKpis(); renderOverview(); renderCharts(); renderTiers(); renderOffers(); phaseHint(); };

  async function load() {
    try {
      const [t, q] = await Promise.all([CC.api('/api/institutions/tiers'), CC.api('/api/institutions/quotes')]);
      state.tiers = t.tiers;
      state.quotes = q.quotes;
      if (!state.editing) resetTierForm();
      renderAll();
    } catch (err) {
      CC.toast(err.message, 'error');
    }
  }
  load();
});
