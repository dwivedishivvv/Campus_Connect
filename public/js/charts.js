/* ==========================================================================
   CampusConnect charts: small, dependency-free SVG charts.
   - columnChart: one series over time (vertical columns, shared baseline)
   - barChart:    categories (horizontal bars, value label at the tip)
   Specs: bars ≤ 24px thick, 4px rounded data end, square at the baseline,
   hairline grid, hover tooltip, "View as table" for accessibility.
   ========================================================================== */
(() => {
  const NS = 'http://www.w3.org/2000/svg';
  const esc = (v) => CC.esc(v);

  /** Path for a bar with 4px rounded corners on the data end only. */
  const roundedBar = (x, y, w, h, r, dir) => {
    r = Math.min(r, w / 2, h / 2);
    if (h <= 0 || w <= 0) return '';
    if (dir === 'up') {
      return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
    }
    return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
  };

  const niceMax = (v) => {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  };

  const tableView = (rows, headers) => `
    <details class="chart-table"><summary>View as table</summary>
      <div class="table-wrap"><table class="table"><thead><tr>${headers.map((h, i) => `<th class="${i ? 'num' : ''}">${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? 'num' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    </details>`;

  const attachHover = (root, data, tipHtml) => {
    const chart = root.querySelector('.chart');
    const tip = document.createElement('div');
    tip.className = 'chart-tip';
    tip.hidden = true;
    chart.append(tip);
    const marks = chart.querySelectorAll('.mark');
    chart.querySelectorAll('.hit').forEach((hit) => {
      const i = Number(hit.dataset.i);
      const show = () => {
        chart.classList.add('is-hovering');
        marks.forEach((m) => m.classList.toggle('is-active', Number(m.dataset.i) === i));
        tip.innerHTML = tipHtml(data[i]);
        tip.hidden = false;
        const box = hit.getBoundingClientRect();
        const host = chart.getBoundingClientRect();
        tip.style.left = `${box.left - host.left + box.width / 2}px`;
        tip.style.top = `${Number(hit.dataset.tipY)}px`;
      };
      const hide = () => { chart.classList.remove('is-hovering'); tip.hidden = true; };
      hit.addEventListener('mouseenter', show);
      hit.addEventListener('focus', show);
      hit.addEventListener('mouseleave', hide);
      hit.addEventListener('blur', hide);
    });
  };

  /**
   * Vertical columns for one series.
   * data: [{ label, value }]; opts: { color, format, tip, height, emptyText, tableHeaders }
   */
  const observed = new WeakMap();
  const watchSize = (el, draw) => {
    const prev = observed.get(el);
    if (prev) prev.ro.disconnect();
    let lastW = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth && Math.abs(el.clientWidth - lastW) > 4) { lastW = el.clientWidth; draw(); }
    });
    ro.observe(el);
    observed.set(el, { ro });
  };

  const columnChart = (el, data, opts = {}) => {
    watchSize(el, () => columnChart.draw(el, data, opts));
    columnChart.draw(el, data, opts);
  };
  columnChart.draw = (el, data, opts) => {
    const W = Math.max(300, el.clientWidth || 520), H = opts.height || 230, padL = 34, padR = 6, padT = 24, padB = 30;
    const color = opts.color || '#4f46e5';
    const format = opts.format || ((v) => String(v));
    if (!data.length || data.every((d) => !d.value)) {
      el.innerHTML = `<div class="chart-empty">${esc(opts.emptyText || 'No data yet')}</div>`;
      return;
    }
    const max = niceMax(Math.max(...data.map((d) => d.value)));
    const plotW = W - padL - padR, plotH = H - padT - padB;
    const band = plotW / data.length;
    const bw = Math.min(24, band * 0.6);
    const y = (v) => padT + plotH - (v / max) * plotH;
    const ticks = opts.integer && !Number.isInteger(max / 2) ? [0, max] : [0, max / 2, max];

    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || 'Column chart')}">`;
    svg += `<g class="grid">${ticks.map((t) => `<line x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}"/>`).join('')}</g>`;
    svg += `<g class="axis">${ticks.map((t) => `<text x="${padL - 8}" y="${y(t) + 4}" text-anchor="end">${esc(opts.tickFormat ? opts.tickFormat(t) : format(t))}</text>`).join('')}`;
    svg += data.map((d, i) => `<text x="${padL + band * i + band / 2}" y="${H - 8}" text-anchor="middle">${esc(d.label)}</text>`).join('') + '</g>';
    data.forEach((d, i) => {
      const x = padL + band * i + (band - bw) / 2;
      const top = y(d.value);
      svg += `<path class="mark" data-i="${i}" fill="${color}" d="${roundedBar(x, top, bw, padT + plotH - top, 4, 'up')}"/>`;
    });
    // label only the latest and the peak (selective labels)
    const peak = data.reduce((m, d, i) => (d.value > data[m].value ? i : m), 0);
    new Set([peak, data.length - 1]).forEach((i) => {
      if (!data[i].value) return;
      svg += `<text class="value-label" x="${padL + band * i + band / 2}" y="${y(data[i].value) - 6}" text-anchor="middle">${esc(format(data[i].value))}</text>`;
    });
    svg += `<line class="baseline" x1="${padL}" x2="${W - padR}" y1="${padT + plotH}" y2="${padT + plotH}"/>`;
    data.forEach((d, i) => {
      svg += `<rect class="hit" tabindex="0" data-i="${i}" data-tip-y="${y(d.value)}" x="${padL + band * i}" y="${padT}" width="${band}" height="${plotH}"><title>${esc(d.label)}: ${esc(format(d.value))}</title></rect>`;
    });
    svg += '</svg>';

    el.innerHTML = `<div class="chart" data-w="${W}">${svg}</div>` +
      tableView(data.map((d) => [d.label, format(d.value)]), opts.tableHeaders || ['Period', 'Value']);
    attachHover(el, data, opts.tip || ((d) => `<b>${esc(format(d.value))}</b>${esc(d.label)}`));
  };

  /**
   * Horizontal bars, one per category, value at the tip. Built in HTML so
   * text stays a fixed, readable size at any card width.
   * data: [{ label, value, color, sub }]
   */
  const barChart = (el, data, opts = {}) => {
    const format = opts.format || ((v) => String(v));
    if (!data.length || data.every((d) => !d.value)) {
      el.innerHTML = `<div class="chart-empty">${esc(opts.emptyText || 'No data yet')}</div>`;
      return;
    }
    const max = Math.max(...data.map((d) => d.value)) || 1;
    const rows = data.map((d, i) => `
      <div class="hbar-row hit" tabindex="0" data-i="${i}" data-tip-y="0">
        <span class="hbar-label">${esc(d.label)}</span>
        <span class="hbar-track"><span class="hbar mark" data-i="${i}" style="width:${d.value ? Math.max(2, (d.value / max) * 100) : 0}%;background:${d.color || '#4f46e5'}"></span></span>
        <span class="hbar-value">${esc(format(d.value))}</span>
      </div>`).join('');
    el.innerHTML = `<div class="chart hbar-chart" role="img" aria-label="${esc(opts.label || 'Bar chart')}">${rows}</div>` +
      tableView(data.map((d) => [d.label, format(d.value)]), opts.tableHeaders || ['Category', 'Value']);

    const chart = el.querySelector('.chart');
    const tip = document.createElement('div');
    tip.className = 'chart-tip';
    tip.hidden = true;
    chart.append(tip);
    chart.querySelectorAll('.hbar-row').forEach((row) => {
      const i = Number(row.dataset.i);
      const show = () => {
        chart.classList.add('is-hovering');
        chart.querySelectorAll('.mark').forEach((m) => m.classList.toggle('is-active', Number(m.dataset.i) === i));
        tip.innerHTML = (opts.tip || ((d) => `<b>${esc(format(d.value))}</b>${esc(d.label)}`))(data[i]);
        tip.hidden = false;
        const bar = row.querySelector('.hbar-track').getBoundingClientRect();
        const host = chart.getBoundingClientRect();
        tip.style.left = `${bar.left - host.left + bar.width / 2}px`;
        tip.style.top = `${bar.top - host.top}px`;
      };
      const hide = () => { chart.classList.remove('is-hovering'); tip.hidden = true; };
      row.addEventListener('mouseenter', show);
      row.addEventListener('focus', show);
      row.addEventListener('mouseleave', hide);
      row.addEventListener('blur', hide);
    });
  };

  /** Group dated items into the last `n` weeks. */
  const weekly = (items, n = 8, dateKey = 'createdAt') => {
    const now = new Date();
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - start.getDay() - 7 * (n - 1));
    const weeks = Array.from({ length: n }, (_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i * 7);
      return { from: d, label: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), value: 0 };
    });
    items.forEach((it) => {
      const t = new Date(it[dateKey]);
      const idx = Math.floor((t - start) / (7 * 864e5));
      if (idx >= 0 && idx < n) weeks[idx].value += 1;
    });
    return weeks;
  };

  const TIER_COLORS = { platinum: '#7c3aed', gold: '#d97706', silver: '#0284c7' };
  const compactInr = (v) => {
    if (v >= 1e7) return `₹${+(v / 1e7).toFixed(1)}Cr`;
    if (v >= 1e5) return `₹${+(v / 1e5).toFixed(1)}L`;
    if (v >= 1e3) return `₹${+(v / 1e3).toFixed(0)}K`;
    return `₹${v}`;
  };

  window.CCCharts = { columnChart, barChart, weekly, TIER_COLORS, compactInr };
})();
