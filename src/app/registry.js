// Implant comparison tab: registry survivorship by implant, ranked within each registry, with a survivorship plot
// that collects whichever implant/registry cells are clicked. Data are bundled (no fetches: connect-src 'none').
import DATA from '../registry/data.json' with { type: 'json' };
import { rankGroup, groupRegistries, cellValue, survivalPoints, pooledPoints, details } from '../registry/compare.js';
import { esc } from './panel.js';

const COLORS = ['#f0a23b', '#6aa9f2', '#4ecb8f', '#ff7b72', '#c792ea', '#f2c14e', '#5fd4d4', '#e58fb7', '#a3be8c', '#d08770'];
const YEARS = [1, 3, 5, 10];

/** Mounts one independent comparison widget in `root`. `opts.open` lists the groups to show expanded. */
export function mountRegistry(root, opts = {}) {
  const st = { year: 5, ci: false, pool: false, series: [], open: new Set(opts.open || DATA.groups.map((g) => g.id)) };
  const byId = Object.fromEntries(DATA.implants.map((im) => [im.id, im]));
  let tip = null;

  function cellHtml(im, reg, rank) {
    const e = im.entries[reg];
    if (!e) return '<td class="rc empty" aria-label="not reported"></td>';
    const v = cellValue(e, st.year);
    const key = `${im.id}|${reg}`;
    const on = st.series.some((s) => s.key === key);
    const tone = rank?.tone || '';
    const text = e.rate ? `${e.rate[0].toFixed(2)}` : v != null ? `${v.toFixed(1)}%` : 'n.a.';
    const sub = e.rate ? '/100 cy' : `n ${e.n.toLocaleString('en-GB')}`;
    return `<td class="rc ${tone}${v == null ? ' na' : ''}${on ? ' sel' : ''}" tabindex="0" data-im="${im.id}" data-reg="${reg}" aria-pressed="${on}">`
      + `<span class="rv">${text}</span><span class="rn">${sub}</span></td>`;
  }

  function groupHtml(g) {
    const ims = DATA.implants.filter((im) => im.group === g.id);
    const regs = groupRegistries(DATA, g.id);
    const ranks = rankGroup(ims, regs, st.year);
    const head = regs.map((r) => `<th scope="col" title="${esc(DATA.registries[r].report)}">${esc(DATA.registries[r].name)}<span class="rc-c">${esc(DATA.registries[r].country)}</span></th>`).join('');
    const rows = ims.map((im) => `<tr><th scope="row" class="ri" data-im="${im.id}" tabindex="0" title="Add every registry's curve for this implant">${esc(im.name)}<span class="rm">${esc(im.maker)}</span></th>`
      + regs.map((r) => cellHtml(im, r, ranks[im.id]?.[r])).join('') + '</tr>').join('');
    return `<details class="rg" data-g="${g.id}"${st.open.has(g.id) ? ' open' : ''}><summary>${esc(g.label)} <span class="rg-n">${ims.length} implants</span></summary>`
      + `<div class="rt-wrap"><table class="rt"><thead><tr><th scope="col" class="ri">Implant</th>${head}</tr></thead><tbody>${rows}</tbody></table></div></details>`;
  }

  function plotHtml() {
    if (!st.series.length) return '<p class="rp-empty">Click any cell to draw that implant\'s survivorship in that registry; click an implant\'s name to add all its registries. Curves from different registries share the axes, so their shapes can be compared directly; tick <i>Combine registries</i> for one line per implant.</p>';
    const W = opts.compact ? 420 : 640, H = opts.compact ? 260 : 300, L = 44, R = 12, T = 12, B = 34;
    // Combined: one line per implant from every registry that reports it (in the first selected series' colour)
    const curves = st.pool
      ? [...new Map(st.series.map((s) => [s.im, s])).values()].map((s) => ({ ...s, key: `pool|${s.im}`, ...pooledPoints(byId[s.im]) }))
      : st.series.map((s) => ({ ...s, ...survivalPoints(byId[s.im].entries[s.reg]) }));
    const xmax = Math.max(5, Math.min(15, Math.ceil(Math.max(...curves.flatMap((c) => c.pts.map((p) => p.t))))));
    const lows = curves.flatMap((c) => c.pts.map((p) => (st.ci ? p.lo : p.s)));
    const ymin = Math.max(0, Math.min(90, Math.floor((Math.min(...lows) - 1) / 5) * 5));
    const x = (t) => L + (t / xmax) * (W - L - R);
    const y = (s) => T + ((100 - s) / (100 - ymin)) * (H - T - B);
    let g = '';
    for (let s = ymin; s <= 100; s += (100 - ymin) > 20 ? 10 : 5) g += `<line x1="${L}" x2="${W - R}" y1="${y(s)}" y2="${y(s)}" class="gl"/><text x="${L - 6}" y="${y(s) + 4}" class="ax" text-anchor="end">${s}%</text>`;
    for (let t = 0; t <= xmax; t += xmax > 10 ? 5 : 1) g += `<text x="${x(t)}" y="${H - B + 16}" class="ax" text-anchor="middle">${t}</text>`;
    g += `<text x="${(L + W - R) / 2}" y="${H - 4}" class="ax" text-anchor="middle">Years since primary</text>`;
    g += `<text x="12" y="${(T + H - B) / 2}" class="ax" text-anchor="middle" transform="rotate(-90 12 ${(T + H - B) / 2})">Unrevised</text>`;
    let bands = '', lines = '';
    for (const c of curves) {
      const pts = c.pts;
      if (st.ci) {
        const up = pts.map((p) => `${x(p.t).toFixed(1)},${y(p.hi).toFixed(1)}`), dn = pts.slice().reverse().map((p) => `${x(p.t).toFixed(1)},${y(p.lo).toFixed(1)}`);
        bands += `<polygon points="${[...up, ...dn].join(' ')}" fill="${c.color}" opacity="0.13"/>`;
      }
      lines += `<polyline points="${pts.map((p) => `${x(p.t).toFixed(1)},${y(p.s).toFixed(1)}`).join(' ')}" fill="none" stroke="${c.color}" stroke-width="2"${c.modelled ? ' stroke-dasharray="6 4"' : ''}/>`;
      const who = (p) => (c.pooled ? `combined ${p.regs.map((r) => DATA.registries[r].name).join(' + ')}` : DATA.registries[c.reg].name);
      if (!c.modelled) lines += pts.slice(1).map((p) => `<circle cx="${x(p.t).toFixed(1)}" cy="${y(p.s).toFixed(1)}" r="3" fill="${c.color}"><title>${esc(byId[c.im].name)}, ${esc(who(p))}: ${p.s.toFixed(1)}% unrevised at ${p.t} years (95% CI ${p.lo.toFixed(1)}–${p.hi.toFixed(1)})</title></circle>`).join('');
    }
    const legend = curves.map((c) => {
      if (c.pooled) {
        const im = byId[c.im], regs = Object.keys(im.entries);
        const n = regs.reduce((a, r) => a + im.entries[r].n, 0);
        return `<li><span class="sw" data-color="${c.color}"></span>${esc(im.name)} · combined <span class="rn">${esc(regs.map((r) => DATA.registries[r].name).join(' + '))}, n ${n.toLocaleString('en-GB')}</span> <button class="link" data-drop-im="${c.im}" aria-label="Remove">×</button></li>`;
      }
      const e = byId[c.im].entries[c.reg];
      return `<li><span class="sw${c.modelled ? ' dash' : ''}" data-color="${c.color}"></span>${esc(byId[c.im].name)} · ${esc(DATA.registries[c.reg].name)} <span class="rn">${esc(e.dx)}, n ${e.n.toLocaleString('en-GB')}${c.modelled ? ', constant-rate curve' : ''}</span> <button class="link" data-drop="${c.key}" aria-label="Remove">×</button></li>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="rp-svg" role="img" aria-label="Survivorship curves">${g}${bands}${lines}</svg><ul class="rp-legend">${legend}</ul>`;
  }

  function render() {
    const yrs = YEARS.map((yv) => `<button data-year="${yv}" class="${yv === st.year ? 'on' : ''}">${yv} yr</button>`).join('');
    root.innerHTML = `<div class="reg">
      <p class="reg-lede">Revision of the most-used shoulder implants in every national registry that publishes implant-level results, each from its latest report. Cells show cumulative revision at the chosen time (NZJR: revisions per 100 component-years). Within each table and registry the lowest revision is <span class="tone-k best">green</span>, the next two <span class="tone-k good">blue</span> and the highest three <span class="tone-k worst">red</span>. Hover for details; click to plot.</p>
      <div class="reg-ctl"><span>Rank by revision at</span><div class="seg" role="group" aria-label="Ranking time">${yrs}</div>
        <label class="chk"><input type="checkbox" data-ci${st.ci ? ' checked' : ''}> 95% CI bands</label>
        <label class="chk" title="One line per implant from every registry that reports it: at each year, the registries' cumulative revisions averaged with inverse-variance weights. Registries differ in case mix and method, so this summarises the published figures; it is not a meta-analysis."><input type="checkbox" data-pool${st.pool ? ' checked' : ''}> Combine registries</label>
        ${st.series.length ? '<button class="link" data-clear>Clear plot</button>' : ''}</div>
      <div class="rp">${plotHtml()}</div>
      ${DATA.groups.map(groupHtml).join('')}
      <details class="reg-src"><summary>Sources and caveats</summary>
        <ul>${Object.values(DATA.registries).map((r) => `<li><b>${esc(r.name)}</b> (${esc(r.country)}): ${esc(r.report)}. ${esc(r.metric)} <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Source ↗</a></li>`).join('')}</ul>
        <p>Registries differ in diagnosis mix, era, what counts as a revision, completeness and how constructs are grouped, so compare the shape and size of differences rather than small gaps, and read the confidence intervals: many overlap. Rankings are among the implants listed here, not adjusted for age, sex or diagnosis. Sweden (SSAR) and Denmark (DSR) publish shoulder survival only by implant type, not by brand; Switzerland (SIRIS) began shoulder registration in 2025; the US AAOS Shoulder &amp; Elbow Registry's 2026 component-level report is not openly downloadable.</p>
      </details></div>`;
    for (const sw of root.querySelectorAll('.sw[data-color]')) { sw.style.background = sw.dataset.color; sw.style.borderTopColor = sw.dataset.color; }
  }

  function toggle(im, reg) {
    const key = `${im}|${reg}`;
    const i = st.series.findIndex((s) => s.key === key);
    if (i >= 0) st.series.splice(i, 1);
    else {
      const used = new Set(st.series.map((s) => s.color));
      st.series.push({ key, im, reg, color: COLORS.find((c) => !used.has(c)) || COLORS[st.series.length % COLORS.length] });
    }
  }

  function hideTip() { if (tip) { tip.remove(); tip = null; } }
  function showTip(td, ev) {
    hideTip();
    const im = byId[td.dataset.im], reg = td.dataset.reg, e = im.entries[reg];
    const ranks = rankGroup(DATA.implants.filter((x) => x.group === im.group), groupRegistries(DATA, im.group), st.year);
    const rows = details(im, reg, e, DATA.registries[reg], ranks[im.id]?.[reg]);
    tip = document.createElement('div');
    tip.className = 'reg-tip';
    tip.innerHTML = `<b>${esc(im.name)}</b> <span class="rm">${esc(im.maker)}</span><dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
    document.body.appendChild(tip);
    const r = td.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    let left = (ev && ev.clientX ? ev.clientX : r.right) + 14, top = (ev && ev.clientY ? ev.clientY : r.top) + 14;
    if (left + w > innerWidth - 8) left = Math.max(8, (ev && ev.clientX ? ev.clientX : r.left) - w - 14);
    if (top + h > innerHeight - 8) top = Math.max(8, innerHeight - h - 8);
    tip.style.left = `${left}px`; tip.style.top = `${top}px`;
  }

  root.addEventListener('click', (ev) => {
    const t = ev.target;
    const yb = t.closest('[data-year]');
    if (yb) { st.year = Number(yb.dataset.year); render(); return; }
    if (t.closest('[data-clear]')) { st.series = []; render(); return; }
    const drop = t.closest('[data-drop]');
    if (drop) { st.series = st.series.filter((s) => s.key !== drop.dataset.drop); render(); return; }
    const dropIm = t.closest('[data-drop-im]');
    if (dropIm) { st.series = st.series.filter((s) => s.im !== dropIm.dataset.dropIm); render(); return; }
    const td = t.closest('td.rc[data-im]');
    if (td) { hideTip(); toggle(td.dataset.im, td.dataset.reg); render(); return; }
    const th = t.closest('th.ri[data-im]');
    if (th) {
      const im = byId[th.dataset.im];
      const regs = Object.keys(im.entries);
      const allOn = regs.every((r) => st.series.some((s) => s.key === `${im.id}|${r}`));
      for (const r of regs) if (allOn === st.series.some((s) => s.key === `${im.id}|${r}`)) toggle(im.id, r);
      render();
    }
  });
  root.addEventListener('change', (ev) => {
    if (ev.target.matches('[data-ci]')) { st.ci = ev.target.checked; render(); }
    if (ev.target.matches('[data-pool]')) { st.pool = ev.target.checked; render(); }
  });
  root.addEventListener('toggle', (ev) => {
    const d = ev.target.closest?.('details.rg');
    if (d) { if (d.open) st.open.add(d.dataset.g); else st.open.delete(d.dataset.g); }
  }, true);
  root.addEventListener('keydown', (ev) => {
    if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches('td.rc[data-im], th.ri[data-im]')) { ev.preventDefault(); ev.target.click(); }
  });
  root.addEventListener('mouseover', (ev) => { const td = ev.target.closest('td.rc[data-im]'); if (td) showTip(td, ev); });
  root.addEventListener('mouseout', (ev) => { if (ev.target.closest('td.rc[data-im]') && !ev.relatedTarget?.closest?.('td.rc[data-im]')) hideTip(); });
  root.addEventListener('focusin', (ev) => { const td = ev.target.closest('td.rc[data-im]'); if (td) showTip(td); });
  root.addEventListener('focusout', hideTip);
  render();
  return { setOpen(ids) { st.open = new Set(ids); render(); }, render };
}

export const registryData = DATA;
