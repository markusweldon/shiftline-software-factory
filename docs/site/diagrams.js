/* Software factory diagrams. One visual language for the page, the README images and the demo.
   Ink is currentColor. Literal hues: steel = agent station, signal = human gate, hazard = the line itself. */
(function () {
  const C = { steel: 'var(--steel,#2B3A4A)', steelEdge: 'var(--steel-edge,#506276)', signal: 'var(--signal,#FF4F1F)', hazard: 'var(--hazard,#FFC21A)', paper: 'var(--bg,#fff)', mute: 'var(--mute,#5B6470)', panel: 'var(--panel,#F2F3F5)' };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 14}" font-weight="${o.w || 500}" text-anchor="${o.a || 'middle'}" fill="${o.fill || 'currentColor'}"${o.mono ? ' font-family="var(--mono,monospace)"' : ''}${o.op ? ` opacity="${o.op}"` : ''}>${esc(s)}</text>`;
  const defs = id => `<defs>
    <marker id="${id}-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker>
    <marker id="${id}-s" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${C.signal}"/></marker>
    <pattern id="${id}-hz" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="18" height="18" fill="${C.hazard}"/><rect width="9" height="18" fill="currentColor" opacity=".88"/></pattern>
  </defs>`;

  /* Derek's line as it is today */
  const LINE = [
    { k: 'you', t: 'You + Claude', s: '/interview', chk: ['spec parses', 'slice valid'] },
    { k: 'opt', t: 'Impact', s: 'optional', chk: ['TOUCH paths', 'vs allowed'] },
    { k: 'opt', t: 'Architect', s: 'optional', chk: ['ADR shape', 'reqs mapped'] },
    { k: 'agent', t: 'Critic', s: 'fresh context', chk: ['HIGH count', 'spec hashed'] },
    { k: 'gate', t: 'Gate 1', s: 'approve spec', chk: ['you approve', 'spec+design'] },
    { k: 'agent', t: 'Test author', s: "can't read src", chk: ['red check', 'tests lock'] },
    { k: 'agent', t: 'Implementer', s: 'only src writer', chk: ['runs suite', 'itself'] },
    { k: 'agent', t: 'Reviewer', s: 'fresh context', chk: ['VERDICT', 'BLOCKERS'] },
    { k: 'gate', t: 'Gate 2', s: 'approve packet', chk: ['you approve', 'the packet'] }
  ];

  function station(n, x, y, w, h, sub) {
    if (n.k === 'gate') {
      const cx = x + w / 2, cy = y + h / 2, r = Math.min(h * .66, w * .42);
      return `<g><path d="M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}z" fill="${C.signal}"/>
        <path d="M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy}z" fill="#fff" opacity=".18"/>
        ${T(cx, cy + 5, n.t, { w: 800, size: 14, fill: '#fff' })}
        ${sub ? T(cx + r + 10, cy + 5, n.s, { a: 'start', size: 13, fill: C.signal, w: 700 }) : ''}</g>`;
    }
    const opt = n.k === 'opt', you = n.k === 'you';
    const fill = you ? 'none' : opt ? 'none' : C.steel;
    const stroke = you ? 'currentColor' : C.steelEdge;
    const ink = you || opt ? 'currentColor' : '#fff';
    return `<g><rect x="${x + 4}" y="${y + 6}" width="${w}" height="${h}" rx="6" fill="currentColor" opacity=".08"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="2"${opt ? ' stroke-dasharray="6 5"' : ''}/>
      ${!you && !opt ? `<rect x="${x}" y="${y}" width="${w}" height="${h / 2}" rx="6" fill="#fff" opacity=".07"/>` : ''}
      ${T(x + w / 2, y + h / 2 - 2, n.t, { w: 700, size: 15, fill: ink })}
      ${T(x + w / 2, y + h / 2 + 17, n.s, { size: 12.5, fill: ink, op: .8 })}</g>`;
  }
  function plate(n, x, y, w) {
    if (!n.chk) return '';
    const g = n.k === 'gate', fs = w < 118 ? 11 : 12;
    return `<g><line x1="${x + w / 2}" y1="${y - 26}" x2="${x + w / 2}" y2="${y - 4}" stroke="${g ? C.signal : 'currentColor'}" stroke-width="1.5" stroke-dasharray="2 3"/>
      <rect x="${x + 4}" y="${y}" width="${w - 8}" height="46" rx="4" fill="${g ? C.signal : C.panel}"/>
      ${g ? `<path d="M${x + 13} ${y + 12}h8v9h-8z" fill="none" stroke="#fff" stroke-width="1.8"/>` : `<path d="M${x + 12} ${y + 15}l4 4l7-8" fill="none" stroke="currentColor" stroke-width="2"/>`}
      ${T(x + 27, y + 19, n.chk[0], { a: 'start', size: fs, mono: 1, fill: g ? '#fff' : 'currentColor', w: g ? 700 : 500 })}${T(x + 27, y + 36, n.chk[1], { a: 'start', size: fs, mono: 1, op: g ? 1 : .75, fill: g ? '#fff' : 'currentColor' })}</g>`;
  }

  function line(W, id = 'ln') {
    if (W < 760) return lineV(W, id);
    const m = 20, n = LINE.length, gap = 12, w = (W - 2 * m - gap * (n - 1)) / n, h = 64, y = 132, belt = y + h + 30;
    let s = defs(id);
    s += `<rect x="0" y="${belt}" width="${W}" height="14" fill="url(#${id}-hz)"/>`;
    const X = i => m + i * (w + gap);
    for (let i = 0; i < n - 1; i++) s += `<line x1="${X(i) + w + 2}" y1="${y + h / 2}" x2="${X(i + 1) - 4}" y2="${y + h / 2}" stroke="currentColor" stroke-width="2" marker-end="url(#${id}-a)"/>`;
    const arc = (a, b, lift, label, sig) => { const x1 = X(a) + w / 2, x2 = X(b) + w / 2, top = y - lift; return `<path d="M${x1} ${y - 6}C${x1} ${top},${x2} ${top},${x2} ${y - 6}" fill="none" stroke="${sig ? C.signal : 'currentColor'}" stroke-width="2"${sig ? ' stroke-dasharray="7 5"' : ''} marker-end="url(#${id}-${sig ? 's' : 'a'})"/>${T((x1 + x2) / 2, y - 6 - .75 * (lift - 6) - 8, label, { size: 12.5, w: 700, fill: sig ? C.signal : 'currentColor' })}`; };
    s += arc(7, 6, 52, 'blockers');
    s += arc(8, 6, 112, 'reject + your note', 1);
    s += arc(4, 3, 52, 'reject', 1);
    LINE.forEach((nd, i) => { s += station(nd, X(i), y, w, h); s += plate(nd, X(i), belt + 54, w); });
    s += `<circle class="token" r="9" cx="${X(0) + w / 2}" cy="${belt + 7}" fill="${C.signal}" stroke="#fff" stroke-width="3"><animate attributeName="cx" values="${X(0) + w / 2};${X(n - 1) + w / 2}" dur="9s" repeatCount="indefinite"/></circle>`;
    s += T(m, belt + 128, 'Below the belt: what pipeline.py checks before the next station may start. No agent grades its own work.', { a: 'start', size: 13, fill: C.mute, w: 600 });
    return { svg: s, H: belt + 140, W };
  }
  function lineV(W, id) {
    const m = 16, h = 56, step = 92, w = Math.min(170, W * .46), x = m + 26;
    let s = defs(id), y = 20;
    const n = LINE.length, H = 20 + n * step;
    s += `<rect x="${m}" y="0" width="12" height="${H}" fill="url(#${id}-hz)"/>`;
    LINE.forEach((nd, i) => {
      const yy = y + i * step;
      if (i < n - 1) s += `<line x1="${x + w / 2}" y1="${yy + h + (nd.k === 'gate' ? 10 : 4)}" x2="${x + w / 2}" y2="${yy + step - 6}" stroke="currentColor" stroke-width="2" marker-end="url(#${id}-a)"/>`;
      s += station(nd, x, yy, w, h, 1);
      if (nd.chk && nd.k !== 'gate') s += `<path d="M${x + w + 14} ${yy + 22}l4 4l7-8" fill="none" stroke="currentColor" stroke-width="2"/>${T(x + w + 30, yy + 26, nd.chk[0], { a: 'start', size: 12, mono: 1 })}${T(x + w + 30, yy + 43, nd.chk[1], { a: 'start', size: 12, mono: 1, op: .75 })}`;
    });
    return { svg: s, H, W };
  }

  /* Autonomy ladder (Dan Shapiro, Jan 2026), zero-indexed */
  const LEVELS = [
    ['0', 'Spicy autocomplete', 'You type, it suggests'],
    ['1', 'Coding intern', 'Hands it a chore'],
    ['2', 'Junior developer', 'Pairs on a feature'],
    ['3', 'Developer as manager', 'You review every diff'],
    ['4', 'Developer as PM', 'You write specs, check outcomes'],
    ['5', 'Dark factory', 'Nobody reads the diff']
  ];
  function ladder(W, id = 'ld') {
    const narrow = W < 640, m = 16, n = LEVELS.length, H = narrow ? 470 : 360;
    let s = defs(id);
    if (narrow) {
      const rowH = 64;
      LEVELS.forEach((L, i) => {
        const y = 34 + i * rowH, bw = 40 + i * ((W - 2 * m - 60) / (n - 1)) * .38;
        const dark = i / (n - 1);
        s += `<rect x="${m}" y="${y}" width="${bw}" height="${rowH - 12}" rx="4" fill="currentColor" opacity="${.12 + dark * .8}"/>`;
        s += T(m + 14, y + 33, L[0], { a: 'start', w: 800, size: 18, fill: dark > .5 ? C.paper : 'currentColor' });
        s += T(m + bw + 12, y + 22, L[1], { a: 'start', w: 700, size: 14 });
        s += T(m + bw + 12, y + 40, L[2], { a: 'start', size: 12.5, fill: C.mute });
      });
      s += `<rect x="2" y="${34 + 3 * rowH}" width="6" height="${rowH * 2 - 12}" fill="${C.signal}"/>`;
      s += T(m, 18, "Derek's scaffold: levels 3 and 4", { a: 'start', size: 12.5, w: 800, fill: C.signal });
      return { svg: s, H: 34 + n * rowH + 10, W };
    }
    const base = H - 70, stepW = (W - 2 * m) / n, stepH = (base - 50) / n;
    LEVELS.forEach((L, i) => {
      const x = m + i * stepW, top = base - (i + 1) * stepH, dark = i / (n - 1);
      s += `<rect x="${x}" y="${top}" width="${stepW - 4}" height="${base - top}" fill="currentColor" opacity="${.1 + dark * .82}"/>`;
      s += `<rect x="${x}" y="${top}" width="${stepW - 4}" height="5" fill="${i === 5 ? C.signal : C.hazard}"/>`;
      s += T(x + 12, top + 34, L[0], { a: 'start', w: 800, size: 26, fill: dark > .45 ? C.paper : 'currentColor' });
      s += T(x + 2, base + 24, L[1], { a: 'start', w: 700, size: 14 });
      s += T(x + 2, base + 44, L[2], { a: 'start', size: 12.5, fill: C.mute });
    });
    const x3 = m + 3 * stepW, x5 = m + 5 * stepW - 4, yb = base - 5 * stepH - 22;
    s += `<path d="M${x3} ${yb + 10}V${yb}H${x5}V${yb + 10}" fill="none" stroke="${C.signal}" stroke-width="2.5"/>`;
    s += T(x3, yb - 10, "Derek's scaffold today", { a: 'start', size: 13.5, w: 800, fill: C.signal });
    return { svg: s, H, W };
  }

  /* Target factory: intake, router, a lit lane and a dark lane, one verification spine, feedback */
  function target(W, id = 'tg') {
    if (W < 760) return targetV(W, id);
    const H = 470, m = 20;
    let s = defs(id);
    const box = (x, y, w, h, t, sub, kind) => {
      const f = kind === 'agent' ? C.steel : kind === 'gate' ? C.signal : kind === 'check' ? C.panel : 'none';
      const ink = kind === 'agent' || kind === 'gate' ? '#fff' : 'currentColor';
      return `<rect x="${x + 4}" y="${y + 5}" width="${w}" height="${h}" rx="6" fill="currentColor" opacity=".07"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${f}" stroke="${kind === 'agent' ? C.steelEdge : kind === 'gate' ? C.signal : 'currentColor'}" stroke-width="${kind === 'check' ? 1.5 : 2}"/>${T(x + w / 2, y + h / 2 + (sub ? -3 : 5), t, { w: 700, size: 14, fill: ink })}${sub ? T(x + w / 2, y + h / 2 + 15, sub, { size: 12, fill: ink, op: .8 }) : ''}`;
    };
    const ar = (x1, y1, x2, y2, lab, sig) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${sig ? C.signal : 'currentColor'}" stroke-width="2" fill="none" marker-end="url(#${id}-${sig ? 's' : 'a'})"/>${lab ? T((x1 + x2) / 2, Math.min(y1, y2) - 8, lab, { size: 12, w: 600, fill: C.mute }) : ''}`;
    const col = (W - 2 * m) / 7.2, bw = col * .86, bh = 58;
    const cx = i => m + i * col;
    const yLit = 70, yDark = 250, yMid = (yLit + yDark) / 2 + bh / 2;
    // zones
    s += `<rect x="${cx(1.95)}" y="${yLit - 34}" width="${cx(5.05) - cx(1.95)}" height="${bh + 66}" rx="8" fill="${C.hazard}" opacity=".16"/>`;
    s += T(cx(1.95) + 12, yLit - 14, 'Lit lane: high-risk changes (auth, payments, migrations, public APIs)', { a: 'start', size: 12.5, w: 700 });
    s += `<rect x="${cx(1.95)}" y="${yDark - 34}" width="${cx(5.05) - cx(1.95)}" height="${bh + 66}" rx="8" fill="#0b0d10" stroke="currentColor" stroke-opacity=".35"/>`;
    s += T(cx(1.95) + 12, yDark - 14, 'Dark lane: low-risk, reversible changes (deps, docs, small fixes)', { a: 'start', size: 12.5, w: 700, fill: '#eceef0' });
    // intake + router
    s += box(cx(0), yMid - bh - 30, bw, bh, 'Intake', 'issues, alerts, findings');
    s += box(cx(0), yMid + 30, bw, bh, 'Router', 'scores risk', 'agent');
    s += ar(cx(0) + bw / 2, yMid - 30, cx(0) + bw / 2, yMid + 26);
    s += ar(cx(0) + bw + 2, yMid + 40, cx(2) - 6, yLit + bh / 2, 'risky');
    s += ar(cx(0) + bw + 2, yMid + 70, cx(2) - 6, yDark + bh / 2, 'safe');
    // lit lane = Derek's line
    s += box(cx(2), yLit, bw, bh, 'Gate 1', 'spec + design', 'gate');
    s += box(cx(3), yLit, bw, bh, 'Tests, code', 'locked, red check', 'agent');
    s += box(cx(4), yLit, bw, bh, 'Gate 2', 'review packet', 'gate');
    s += ar(cx(2) + bw + 2, yLit + bh / 2, cx(3) - 4, yLit + bh / 2) + ar(cx(3) + bw + 2, yLit + bh / 2, cx(4) - 4, yLit + bh / 2);
    // dark lane
    s += box(cx(2), yDark, bw, bh, 'Spec from ticket', 'no human gate', 'agent');
    s += box(cx(3), yDark, bw, bh, 'Tests, code', 'same spine', 'agent');
    s += box(cx(4), yDark, bw, bh, 'Auto-merge', 'if every check passes', 'agent');
    s += ar(cx(2) + bw + 2, yDark + bh / 2, cx(3) - 4, yDark + bh / 2) + ar(cx(3) + bw + 2, yDark + bh / 2, cx(4) - 4, yDark + bh / 2);
    // verification spine
    const vx = cx(5.25), vw = col * 1.15;
    s += `<rect x="${vx}" y="${yLit - 34}" width="${vw}" height="${yDark + bh + 32 - (yLit - 34)}" rx="8" fill="none" stroke="currentColor" stroke-width="2"/>`;
    s += T(vx + vw / 2, yLit - 14, 'Verification spine', { w: 800, size: 13 });
    ['Locked tests', 'Hidden scenarios', 'Snyk scan', 'Mutation score', 'CI re-verify'].forEach((t, i) => {
      const yy = yLit + 2 + i * 50;
      s += `<rect x="${vx + 10}" y="${yy}" width="${vw - 20}" height="38" rx="4" fill="${C.panel}"/><path d="M${vx + 20} ${yy + 19}l4 4l7-8" fill="none" stroke="currentColor" stroke-width="2"/>${T(vx + 36, yy + 24, t, { a: 'start', size: 12.5, w: 600 })}`;
    });
    s += ar(cx(4) + bw + 2, yLit + bh / 2, vx - 4, yLit + bh / 2) + ar(cx(4) + bw + 2, yDark + bh / 2, vx - 4, yDark + bh / 2);
    // ship + feedback
    const sx = vx + vw + 22, sw = W - m - sx;
    s += box(sx, yMid - bh / 2 + 30, sw, bh, 'Ship', 'deploy, monitor');
    s += ar(vx + vw + 2, yMid + 30, sx - 4, yMid + 30);
    const fy = H - 30;
    s += `<path d="M${sx + sw / 2} ${yMid + bh / 2 + 34}V${fy}H${cx(0) + bw / 2}V${yMid + bh + 34}" fill="none" stroke="${C.signal}" stroke-width="2" stroke-dasharray="7 5" marker-end="url(#${id}-s)"/>`;
    s += T((sx + cx(0)) / 2 + bw / 2, fy - 10, 'Production signals and failed checks become new intake. Cost and tokens logged per run.', { size: 12.5, w: 700, fill: C.signal });
    return { svg: s, H, W };
  }
  function targetV(W, id) {
    const m = 16, w = W - 2 * m;
    const rows = [['Intake', 'issues, alerts, findings', 'plain'], ['Router', 'scores risk', 'agent'], ['Lit lane', 'Gate 1, tests, code, Gate 2', 'gate'], ['Dark lane', 'tests, code, auto-merge', 'dark'], ['Verification spine', 'locked tests, hidden scenarios, Snyk scan, mutation, CI', 'check'], ['Ship', 'deploy, monitor, feed back to intake', 'plain']];
    let s = defs(id), y = 10;
    rows.forEach((r, i) => {
      const f = r[2] === 'agent' ? C.steel : r[2] === 'gate' ? C.signal : r[2] === 'dark' ? '#0b0d10' : r[2] === 'check' ? C.panel : 'none';
      const ink = ['agent', 'gate'].includes(r[2]) ? '#fff' : r[2] === 'dark' ? '#eceef0' : 'currentColor';
      s += `<rect x="${m}" y="${y}" width="${w}" height="58" rx="6" fill="${f}" stroke="currentColor" stroke-width="${f === 'none' ? 2 : 0}"/>${T(m + 14, y + 25, r[0], { a: 'start', w: 800, size: 15, fill: ink })}${T(m + 14, y + 44, r[1], { a: 'start', size: 12.5, fill: ink, op: .85 })}`;
      if (i < rows.length - 1) s += `<line x1="${W / 2}" y1="${y + 60}" x2="${W / 2}" y2="${y + 80}" stroke="currentColor" stroke-width="2" marker-end="url(#${id}-a)"/>`;
      y += 84;
    });
    return { svg: s, H: y, W };
  }

  /* Three enforcement layers along one slice's timeline */
  function layers(W, id = 'ly') {
    const narrow = W < 760, m = 16, lab = narrow ? 18 : 190, x0 = m + lab, x1 = W - m - (narrow ? 10 : 0);
    const bands = [
      { t: 'Hooks', s: 'before every tool call', c: C.steelEdge },
      { t: 'Scripts', s: 'after every stage', c: 'currentColor' },
      { t: 'You', s: 'at two gates', c: C.signal }
    ];
    const bh = narrow ? 112 : 96, gap = 14, top = 34;
    let s = defs(id);
    s += `<line x1="${x0}" y1="${top - 14}" x2="${x1 - 4}" y2="${top - 14}" stroke="currentColor" stroke-width="1.5" marker-end="url(#${id}-a)"/>`;
    s += T(x0, top - 22, 'one slice, start to ship', { a: 'start', size: 12.5, w: 700, fill: C.mute });
    const stages = ['critic', 'tests', 'implement', 'review'];
    const span = (x1 - x0) / 6;
    const sx = i => x0 + span * (i < 1 ? i + .5 : i + 1.5);
    bands.forEach((b, i) => {
      const y = top + i * (bh + gap);
      s += `<rect x="${m}" y="${y}" width="${W - 2 * m}" height="${bh}" rx="8" fill="${C.panel}"/>`;
      s += `<rect x="${m}" y="${y}" width="6" height="${bh}" rx="3" fill="${b.c}"/>`;
      if (narrow) { s += T(m + 18, y + 22, b.t + ', ' + b.s, { a: 'start', size: 13.5, w: 800 }); }
      else { s += T(m + 22, y + bh / 2 - 2, b.t, { a: 'start', size: 17, w: 800 }) + T(m + 22, y + bh / 2 + 18, b.s, { a: 'start', size: 13, fill: C.mute }); }
      const cy = y + (narrow ? 66 : bh / 2);
      if (i === 0) {
        const calls = ['Read', 'Write', 'Agent', 'Read', 'Edit', 'Write', 'Read', 'Agent', 'Write', 'Read', 'Grep', 'Write'];
        const n = narrow ? 5 : calls.length, cw = (x1 - x0 - 10) / n;
        for (let k = 0; k < n; k++) {
          const cx = x0 + k * cw + cw / 2, blocked = k === (narrow ? 3 : 6);
          s += `<rect x="${cx - cw / 2 + 4}" y="${cy - 16}" width="${cw - 8}" height="32" rx="5" fill="${blocked ? C.signal : C.steel}"/>`;
          s += `<rect x="${cx - cw / 2 + 4}" y="${cy - 22}" width="3" height="44" fill="${C.steelEdge}"/>`;
          s += T(cx + 2, cy + 5, blocked ? 'blocked' : calls[k], { size: 12, w: 700, fill: '#fff' });
        }
        if (!narrow) s += T(x0 + 6 * ((x1 - x0 - 10) / 12) + (x1 - x0 - 10) / 24, cy + 34, 'test author tried to search the project root', { size: 12, w: 700, fill: C.signal });
      }
      if (i === 1) {
        stages.forEach((st, k) => {
          const nw = (x1 - x0) / 4, x = narrow ? x0 + k * nw + 3 : sx(k) - span / 2 + 6, w = narrow ? nw - 6 : span - 12;
          if (narrow) { s += `<rect x="${x}" y="${cy - 17}" width="${w}" height="34" rx="5" fill="none" stroke="currentColor" stroke-width="1.5"/>` + T(x + w / 2, cy + 5, st === 'implement' ? 'impl.' : st, { size: 12, w: 700 }); return; }
          s += `<rect x="${x}" y="${cy - 17}" width="${w}" height="34" rx="5" fill="none" stroke="currentColor" stroke-width="1.5"/>`;
          s += T(x + w / 2 - 8, cy + 5, st, { size: 12.5, w: 700 });
          s += `<path d="M${x + w - 18} ${cy}l4 4l8-9" fill="none" stroke="currentColor" stroke-width="2.2"/>`;
        });
        if (!narrow) s += T(x0, cy + 36, 'scope diff · test lock · red check · suite run · security scan · report parse', { a: 'start', size: 12, mono: 1, fill: C.mute });
      }
      if (i === 2) {
        const gs = narrow ? [[x0 + 22, 'Gate 1: spec'], [x0 + (x1 - x0) / 2 + 22, 'Gate 2: packet']] : [[sx(0) + span, 'Gate 1: spec'], [x1 - span * .4, 'Gate 2: packet']];
        gs.forEach(([gx, t]) => {
          const r = narrow ? 16 : 22;
          s += `<path d="M${gx} ${cy - r}l${r} ${r}l-${r} ${r}l-${r}-${r}z" fill="${C.signal}"/>`;
          s += narrow ? T(gx + r + 6, cy + 5, t, { a: 'start', size: 12.5, w: 800, fill: C.signal }) : T(gx - 30, cy + 5, t, { a: 'end', size: 13, w: 800, fill: C.signal });
        });
      }
    });
    return { svg: s, H: top + 3 * bh + 2 * gap + 6, W };
  }

  /* Brownfield adoption: /baseline turns observed behavior into a safety net, with the person deciding */
  function baseline(W, id = 'bl') {
    const narrow = W < 760, m = 16;
    let s = defs(id);
    const card = (x, y, w, h, t, sub, kind) => {
      const f = kind === 'you' ? C.signal : kind === 'steel' ? C.steel : kind === 'panel' ? C.panel : 'none';
      const ink = kind === 'you' || kind === 'steel' ? '#fff' : 'currentColor';
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${f}" stroke="${kind ? 'none' : 'currentColor'}" stroke-width="2"/>${T(x + 14, y + 24, t, { a: 'start', size: 14, w: 800, fill: ink })}${sub ? T(x + 14, y + 43, sub, { a: 'start', size: 12.5, fill: ink, op: .85 }) : ''}`;
    };
    const outs = [['Intended', '[test, baseline] requirement', 'tests must PASS on today\'s code'], ['Accidental', 'Known quirks, not a requirement', 'never protected by a test'], ['Unknown', 'Open questions', 'parked until you decide']];
    if (narrow) {
      let y = 8; const w = W - 2 * m;
      s += card(m, y, w, 56, 'Existing code', 'and its current tests'); y += 74;
      s += card(m, y, w, 56, '/baseline reads it', 'lists behaviors with evidence', 'steel'); y += 74;
      s += card(m, y, w, 56, 'You classify each one', 'one at a time', 'you'); y += 74;
      outs.forEach(o => { s += card(m, y, w, 56, o[0] + ': ' + o[1], o[2], 'panel'); y += 64; });
      s += card(m, y + 8, w, 56, 'Characterization tests, locked', 'the safety net for every later slice'); y += 72;
      return { svg: s, H: y, W };
    }
    const H = 330, cw = (W - 2 * m - 3 * 34) / 4, X = i => m + i * (cw + 34);
    s += card(X(0), 40, cw, 60, 'Existing code', 'and its current tests');
    s += card(X(0), 130, cw, 60, 'Failing tests today', 'accepted once, by you', 'panel');
    s += T(X(0) + 14, 218, 'pipeline/known_failures.json', { a: 'start', size: 12, mono: 1, fill: C.mute });
    s += card(X(1), 85, cw, 60, '/baseline reads it', 'behaviors, with evidence', 'steel');
    s += `<path d="M${X(0) + cw + 2} 70L${X(1) - 6} 108" stroke="currentColor" stroke-width="2" fill="none" marker-end="url(#${id}-a)"/>`;
    s += `<path d="M${X(1) + cw + 2} 115L${X(2) - 6} 115" stroke="currentColor" stroke-width="2" fill="none" marker-end="url(#${id}-a)"/>`;
    s += `<path d="M${X(2) + cw / 2} 40l40 75l-40 75l-40-75z" fill="${C.signal}"/>`;
    s += T(X(2) + cw / 2, 112, 'You', { size: 15, w: 800, fill: '#fff' }) + T(X(2) + cw / 2, 130, 'classify', { size: 12.5, w: 700, fill: '#fff' });
    s += T(X(2) + cw / 2, 214, 'one behavior at a time', { size: 12.5, w: 700, fill: C.signal });
    outs.forEach((o, i) => {
      const y = 22 + i * 66;
      s += `<path d="M${X(2) + cw / 2 + 42} 115C${X(3) - 30} 115,${X(3) - 40} ${y + 28},${X(3) - 6} ${y + 28}" stroke="${C.signal}" stroke-width="2" fill="none" marker-end="url(#${id}-s)"/>`;
      s += card(X(3), y, cw, 56, o[0], o[1], i === 0 ? 'steel' : 'panel');
    });
    s += `<rect x="${m}" y="${H - 72}" width="${W - 2 * m}" height="14" fill="url(#${id}-hz)"/>`;
    s += T(m, H - 32, 'Intended behaviors become locked characterization tests: the safety net every later slice must keep green.', { a: 'start', size: 13.5, w: 700 });
    return { svg: s, H, W };
  }

  window.FactoryDiagrams = { line, ladder, target, layers, baseline };
  window.mountDiagram = (el, name) => {
    const draw = () => { const W = Math.max(320, el.clientWidth); const d = window.FactoryDiagrams[name](W, name + Math.round(W)); el.innerHTML = `<svg viewBox="0 0 ${d.W} ${d.H}" width="${d.W}" height="${d.H}" role="img" aria-label="${el.dataset.label || ''}" font-family="var(--sans,sans-serif)">${d.svg}</svg>`; };
    const ro = new ResizeObserver(draw); ro.observe(el); draw();
  };
})();
