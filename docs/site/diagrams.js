/* Shiftline diagrams: one visual language for the README images, the explainer page and the demo.
   Neon control room. Every diagram draws its own dark panel, so it reads the same on any page.
   violet = agent station · lime = script check · pink = human gate · cyan = dark lane · dashed = planned */
(function () {
  const K = {
    bg: '#07060D', panel: '#100D1C', card: '#17132A', rule: '#2A2445', grid: '#1A1630',
    ink: '#EDE9FE', mute: '#8E86A8', dim: '#5E5778',
    violet: '#8B5CF6', violetHi: '#C4B5FD', violetFill: '#1F1640',
    lime: '#A3E635', limeFill: '#16210A',
    pink: '#F472B6', pinkFill: '#2A0F22',
    cyan: '#22D3EE', cyanFill: '#06222A'
  };
  const SANS = "'Space Grotesk', system-ui, sans-serif", MONO = "'JetBrains Mono', ui-monospace, monospace";
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 14}" font-weight="${o.w || 500}" text-anchor="${o.a || 'middle'}" fill="${o.fill || K.ink}"${o.mono ? ` font-family="${MONO}"` : ''}${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.op ? ` opacity="${o.op}"` : ''}>${esc(s)}</text>`;
  const defs = id => `<defs>
    <filter id="${id}-g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="${id}-g2" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
    <pattern id="${id}-dots" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.2" fill="${K.grid}"/></pattern>
    ${['violet', 'lime', 'pink', 'cyan', 'mute'].map(c => `<marker id="${id}-${c}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${K[c]}"/></marker>`).join('')}
    <linearGradient id="${id}-lad" x1="0" x2="1"><stop offset="0" stop-color="${K.violet}"/><stop offset="1" stop-color="${K.cyan}"/></linearGradient>
  </defs>`;
  const frame = (id, W, H, label) => `${defs(id)}<rect width="${W}" height="${H}" rx="18" fill="${K.bg}"/><rect width="${W}" height="${H}" rx="18" fill="url(#${id}-dots)"/><rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="17.5" fill="none" stroke="${K.rule}" stroke-width="1.5"/>` +
    (label ? `<circle cx="34" cy="34" r="4.5" fill="${K.lime}" filter="url(#${id}-g)"/>${T(48, 39, label, { a: 'start', size: 12.5, w: 700, mono: 1, fill: K.mute, ls: 1.5 })}` : '');
  const chip = (x, y, txt, col, a = 'start') => {
    const w = txt.length * 7.4 + 16, x0 = a === 'end' ? x - w : a === 'middle' ? x - w / 2 : x;
    return `<rect x="${x0}" y="${y - 12}" width="${w}" height="18" rx="9" fill="${K.bg}" stroke="${col}" stroke-width="1.2"${col === K.dim ? ' stroke-dasharray="3 3"' : ''}/>${T(x0 + w / 2, y + 1.5, txt, { size: 10.5, w: 700, mono: 1, fill: col === K.dim ? K.mute : col, ls: 1 })}`;
  };
  const tone = k => ({ agent: [K.violetFill, K.violet, K.ink], check: [K.limeFill, K.lime, K.ink], human: [K.pinkFill, K.pink, K.ink], dark: [K.cyanFill, K.cyan, K.ink], plain: [K.card, K.rule, K.ink], planned: [K.panel, K.dim, K.mute] }[k]);
  function box(id, x, y, w, h, t, sub, kind = 'plain', o = {}) {
    const [f, s, ink] = tone(kind), dash = kind === 'planned' || o.planned ? ' stroke-dasharray="5 4"' : '';
    const glow = ['agent', 'human', 'dark', 'check'].includes(kind) && !o.planned ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="none" stroke="${s}" stroke-width="2" opacity=".55" filter="url(#${id}-g2)"/>` : '';
    return `${glow}<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${f}" stroke="${s}" stroke-width="1.6"${dash}/>` +
      T(x + (o.left ? 14 : w / 2), y + h / 2 + (sub ? -3 : 5), t, { a: o.left ? 'start' : 'middle', w: 700, size: o.size || 14.5, fill: o.planned ? K.mute : ink }) +
      (sub ? T(x + (o.left ? 14 : w / 2), y + h / 2 + 15, sub, { a: o.left ? 'start' : 'middle', size: o.subSize || 11.5, fill: K.mute, mono: 1 }) : '');
  }
  function gate(id, cx, cy, r, label, o = {}) {
    return `<path d="M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}z" fill="${K.pink}" opacity=".5" filter="url(#${id}-g2)"/>` +
      `<path d="M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}z" fill="${K.pinkFill}" stroke="${K.pink}" stroke-width="2"/>` +
      (label ? T(cx, cy + 4.5, label, { size: o.size || 12.5, w: 700, fill: K.pink }) : '');
  }
  const arrow = (id, d, col = 'mute', o = {}) => `<path d="${d}" fill="none" stroke="${K[col]}" stroke-width="${o.w || 1.8}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''} marker-end="url(#${id}-${col})"/>`;
  const tick = (x, y, col = K.lime) => `<path d="M${x} ${y}l4 4l8-9" fill="none" stroke="${col}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
  const legend = (x, y, items) => { let s = '', cx = x; for (const [t, c, k] of items) { const sw = k === 'gate' ? `<path d="M${cx + 6} ${y - 11}l6 6l-6 6l-6-6z" fill="${K.pinkFill}" stroke="${c}" stroke-width="1.6"/>` : `<rect x="${cx}" y="${y - 10}" width="12" height="12" rx="3" fill="${k === 'planned' ? 'none' : K.bg}" stroke="${c}" stroke-width="1.6"${k === 'planned' ? ' stroke-dasharray="3 2"' : ''}/>`; s += sw + T(cx + 20, y, t, { a: 'start', size: 12, fill: K.mute, w: 600 }); cx += 28 + t.length * 6.9; } return { s, end: cx }; };
  const LEG = [['agent', K.violet], ['script check', K.lime], ['human gate', K.pink, 'gate'], ['dark lane', K.cyan], ['planned', K.dim, 'planned']];
  const legendRight = (W, y) => { const probe = legend(0, y, LEG); return legend(W - 30 - probe.end, y, LEG).s; };

  /* 1. The factory floor: intake, router, a lit lane and a dark lane, one verification spine, ship, feedback */
  function factory(W, id = 'fx') {
    if (W < 860) return factoryV(W, id);
    W = 1320;
    const H = 640;
    let s = frame(id, W, H, 'SHIFTLINE · THE FACTORY FLOOR') + legendRight(W, 39);
    const L0 = 336, L1 = 936, litY = 96, litH = 206, darkY = 330, darkH = 176, litMid = litY + 110, darkMid = darkY + 95;
    s += box(id, 30, 232, 130, 70, 'Intake', 'issues · alerts', 'planned');
    s += chip(95, 330, 'TODAY: /interview', K.violetHi, 'middle');
    const rx = 232, ry = 267, rr = 54;
    s += arrow(id, `M162 ${ry}H${rx - rr - 6}`);
    s += `<path d="M${rx} ${ry - rr}L${rx + rr} ${ry}L${rx} ${ry + rr}L${rx - rr} ${ry}z" fill="${K.panel}" stroke="${K.dim}" stroke-width="1.6" stroke-dasharray="5 4"/>`;
    s += T(rx, ry - 2, 'Risk', { size: 13.5, w: 700, fill: K.mute }) + T(rx, ry + 14, 'router', { size: 13.5, w: 700, fill: K.mute });
    s += arrow(id, `M${rx + 22} ${ry - 34}C${rx + 40} ${litMid},${L0 - 40} ${litMid},${L0 - 6} ${litMid}`, 'pink');
    s += T(rx + 40, litMid - 12, 'risky', { a: 'start', size: 12, w: 700, fill: K.pink, mono: 1 });
    s += arrow(id, `M${rx + 22} ${ry + 34}C${rx + 40} ${darkMid},${L0 - 40} ${darkMid},${L0 - 6} ${darkMid}`, 'cyan', { dash: '6 4' });
    s += T(rx + 40, darkMid + 24, 'safe', { a: 'start', size: 12, w: 700, fill: K.cyan, mono: 1 });
    s += `<rect x="${L0}" y="${litY}" width="${L1 - L0}" height="${litH}" rx="14" fill="${K.pinkFill}" fill-opacity=".35" stroke="${K.pink}" stroke-opacity=".55" stroke-width="1.4"/>`;
    s += T(L0 + 18, litY + 30, 'LIT LANE', { a: 'start', size: 13, w: 700, mono: 1, fill: K.pink, ls: 2 }) + T(L0 + 112, litY + 30, 'auth · payments · data · public APIs', { a: 'start', size: 12.5, fill: K.mute });
    s += chip(L1 - 18, litY + 27, 'LIVE', K.lime, 'end');
    const lit = [['Spec', 'you + agent', 'agent'], ['Critic', 'fresh ctx', 'agent'], ['G1'], ['Tests', 'locked', 'agent'], ['Build', 'src only', 'agent'], ['Review', 'fresh ctx', 'agent'], ['G2']];
    const lw = 72, lg = (L1 - L0 - 36 - lw * lit.length) / (lit.length - 1), lh = 66, ly = litMid - lh / 2;
    lit.forEach((n, i) => {
      const x = L0 + 18 + i * (lw + lg);
      if (i) s += arrow(id, `M${x - lg + 1} ${litMid}H${x - 3}`, 'violet', { w: 1.5 });
      s += n.length === 1 ? gate(id, x + lw / 2, litMid, 32, 'YOU', { size: 12 }) : box(id, x, ly, lw, lh, n[0], n[1], n[2], { size: 13.5, subSize: 10 });
    });
    s += T(L0 + 18, litY + litH - 20, 'two human gates · a script verifies every stage · each role in a fresh context', { a: 'start', size: 11.5, mono: 1, fill: K.mute });
    s += `<rect x="${L0}" y="${darkY}" width="${L1 - L0}" height="${darkH}" rx="14" fill="${K.cyanFill}" fill-opacity=".35" stroke="${K.cyan}" stroke-opacity=".5" stroke-width="1.4" stroke-dasharray="7 5"/>`;
    s += T(L0 + 18, darkY + 30, 'DARK LANE', { a: 'start', size: 13, w: 700, mono: 1, fill: K.cyan, ls: 2 }) + T(L0 + 124, darkY + 30, 'deps · docs · small reversible fixes', { a: 'start', size: 12.5, fill: K.mute });
    s += chip(L1 - 18, darkY + 27, 'PLANNED', K.dim, 'end');
    const dark = [['Spec', 'from ticket'], ['Tests', 'agent'], ['Build', 'agent'], ['Review', 'agent'], ['Merge', 'no human']];
    const dw = 92, dg = (L1 - L0 - 36 - dw * dark.length) / (dark.length - 1), dh = 58, dy = darkMid - dh / 2;
    dark.forEach((t, i) => {
      const x = L0 + 18 + i * (dw + dg);
      if (i) s += arrow(id, `M${x - dg + 2} ${darkMid}H${x - 4}`, 'cyan', { w: 1.5, dash: '4 3' });
      s += box(id, x, dy, dw, dh, t[0], t[1], 'dark', { size: 13.5, subSize: 10, planned: 1 });
    });
    s += T(L0 + 18, darkY + darkH - 20, 'same roles, same spine · no gate · every merge is reversible', { a: 'start', size: 11.5, mono: 1, fill: K.mute });
    const SX = 974, SW = 172, SY = 74, SH = 460;
    s += `<rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" rx="14" fill="${K.limeFill}" fill-opacity=".5" stroke="${K.lime}" stroke-width="1.6"/>`;
    s += `<rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" rx="14" fill="none" stroke="${K.lime}" stroke-width="2" opacity=".35" filter="url(#${id}-g2)"/>`;
    s += T(SX + SW / 2, SY + 30, 'VERIFICATION', { size: 12.5, w: 700, mono: 1, fill: K.lime, ls: 2 }) + T(SX + SW / 2, SY + 47, 'SPINE', { size: 12.5, w: 700, mono: 1, fill: K.lime, ls: 2 });
    const checks = [['Scope diff', 1], ['Test lock', 1], ['Red check', 1], ['Suite run', 1], ['Snyk scan', 1], ['Report parse', 1], ['Hidden tests', 0], ['Mutation', 0], ['CI re-verify', 0]];
    checks.forEach(([t, live], i) => {
      const y = SY + 66 + i * 42;
      s += `<rect x="${SX + 12}" y="${y}" width="${SW - 24}" height="32" rx="7" fill="${K.bg}" stroke="${live ? K.lime : K.dim}" stroke-opacity="${live ? .45 : 1}" stroke-width="1.2"${live ? '' : ' stroke-dasharray="3 3"'}/>`;
      s += live ? tick(SX + 24, y + 16) : `<circle cx="${SX + 29}" cy="${y + 16}" r="4.5" fill="none" stroke="${K.dim}" stroke-width="1.6"/>`;
      s += T(SX + 44, y + 21, t, { a: 'start', size: 13, w: 600, fill: live ? K.ink : K.mute });
    });
    s += arrow(id, `M${L1 + 2} ${litMid}H${SX - 4}`, 'pink') + arrow(id, `M${L1 + 2} ${darkMid}H${SX - 4}`, 'cyan', { dash: '6 4' });
    const shX = SX + SW + 30, shW = W - 30 - shX, shY = 266;
    s += box(id, shX, shY, shW, 74, 'Ship', 'merge + deploy', 'check', { size: 16, subSize: 10.5 });
    s += arrow(id, `M${SX + SW + 2} ${shY + 37}H${shX - 4}`, 'lime');
    const fy = 592;
    s += arrow(id, `M${shX + shW / 2} ${shY + 76}V${fy}H95V350`, 'violet', { dash: '7 5' });
    s += `<rect x="${(W - 600) / 2}" y="${fy - 14}" width="600" height="28" rx="14" fill="${K.bg}"/>`;
    s += T(W / 2, fy + 5, 'production signals, failed checks and Snyk findings become new intake', { size: 13, w: 600, fill: K.violetHi });
    return { svg: s, H, W };
  }
  function factoryV(W, id) {
    const m = 18, w = W - 2 * m;
    const rows = [
      ['Intake', 'issues · alerts · /interview today', 'planned'], ['Risk router', 'risky → lit · safe → dark', 'planned'],
      ['Lit lane', 'critic · tests · build · review · 2 gates', 'human'], ['Dark lane', 'spec · tests · build · auto-merge', 'dark', 1],
      ['Verification spine', 'scope · lock · red check · suite · Snyk', 'check'], ['Ship', 'merge, then signals feed intake', 'check']
    ];
    let s = '', y = 62;
    rows.forEach((r, i) => {
      s += box(id, m, y, w, 64, r[0], r[1], r[2], { left: 1, size: 15, subSize: 10.5, planned: r[3] || r[2] === 'planned' });
      if (i < rows.length - 1) s += arrow(id, `M${W / 2} ${y + 66}V${y + 84}`, 'violet');
      y += 88;
    });
    return { svg: frame(id, W, y + 6, 'THE FACTORY FLOOR') + s, H: y + 6, W };
  }

  /* 2. The lit lane, station by station, with what the script checks under each */
  const LINE = [
    { k: 'you', t: 'You + Claude', s: '/interview', chk: ['spec parses', 'slice valid'] },
    { k: 'opt', t: 'Impact', s: 'optional', chk: ['TOUCH paths', 'in scope'] },
    { k: 'opt', t: 'Architect', s: 'optional', chk: ['ADR shape', 'reqs mapped'] },
    { k: 'agent', t: 'Critic', s: 'fresh context', chk: ['HIGH count', 'spec hashed'] },
    { k: 'gate', t: 'Gate 1', s: 'spec', chk: ['you approve', 'spec+design'] },
    { k: 'agent', t: 'Test author', s: "can't read src", chk: ['red check', 'tests lock'] },
    { k: 'agent', t: 'Implementer', s: 'only src writer', chk: ['suite run', 'Snyk scan'] },
    { k: 'agent', t: 'Reviewer', s: 'fresh context', chk: ['VERDICT', 'BLOCKERS'] },
    { k: 'gate', t: 'Gate 2', s: 'packet', chk: ['you approve', 'the packet'] }
  ];
  function line(W, id = 'ln') {
    if (W < 860) return lineV(W, id);
    W = Math.max(W, 1180);
    const m = 30, n = LINE.length, gap = 14, w = (W - 2 * m - gap * (n - 1)) / n, h = 70, y = 196, belt = y + h + 34, H = belt + 140;
    let s = frame(id, W, H, 'THE LIT LANE · STATION BY STATION') + legendRight(W, 39);
    const X = i => m + i * (w + gap);
    s += `<rect x="${m - 8}" y="${belt}" width="${W - 2 * m + 16}" height="8" rx="4" fill="${K.lime}" opacity=".18"/>`;
    s += `<line x1="${m}" y1="${belt + 4}" x2="${W - m}" y2="${belt + 4}" stroke="${K.lime}" stroke-width="2" stroke-dasharray="2 10" stroke-linecap="round"><animate attributeName="stroke-dashoffset" values="24;0" dur="1s" repeatCount="indefinite"/></line>`;
    for (let i = 0; i < n - 1; i++) s += arrow(id, `M${X(i) + w + 2} ${y + h / 2}H${X(i + 1) - 4}`, 'violet', { w: 1.6 });
    const arc = (a, b, lift, label, col) => { const x1 = X(a) + w / 2, x2 = X(b) + w / 2, top = y - lift; return arrow(id, `M${x1} ${y - 8}C${x1} ${top},${x2} ${top},${x2} ${y - 8}`, col, { dash: '6 4' }) + T((x1 + x2) / 2, y - 8 - .75 * (lift - 8) - 8, label, { size: 12, w: 700, mono: 1, fill: K[col] }); };
    s += arc(7, 6, 48, 'blockers', 'violet') + arc(8, 6, 104, 'reject + your note', 'pink') + arc(4, 3, 48, 'reject', 'pink');
    LINE.forEach((nd, i) => {
      const x = X(i);
      s += nd.k === 'gate' ? gate(id, x + w / 2, y + h / 2, 38, nd.t.toUpperCase(), { size: 12 }) :
        box(id, x, y, w, h, nd.t, nd.s, nd.k === 'you' ? 'plain' : nd.k === 'opt' ? 'planned' : 'agent', { size: 14, subSize: 10.5 });
      const py = belt + 30, g = nd.k === 'gate', c = g ? K.pink : K.lime;
      s += `<line x1="${x + w / 2}" y1="${belt + 10}" x2="${x + w / 2}" y2="${py - 2}" stroke="${c}" stroke-width="1.2" stroke-dasharray="2 3"/>`;
      s += `<rect x="${x + 3}" y="${py}" width="${w - 6}" height="50" rx="8" fill="${g ? K.pinkFill : K.limeFill}" stroke="${c}" stroke-opacity=".5" stroke-width="1.2"/>`;
      s += (g ? `<rect x="${x + 13}" y="${py + 12}" width="9" height="10" rx="2" fill="none" stroke="${c}" stroke-width="1.8"/>` : tick(x + 12, py + 15, c));
      s += T(x + 28, py + 21, nd.chk[0], { a: 'start', size: 11, mono: 1, w: 700, fill: K.ink }) + T(x + 28, py + 38, nd.chk[1], { a: 'start', size: 11, mono: 1, fill: K.mute });
    });
    s += `<circle r="7" cy="${belt + 4}" fill="${K.lime}" filter="url(#${id}-g)"><animate attributeName="cx" values="${X(0) + w / 2};${X(n - 1) + w / 2}" dur="9s" repeatCount="indefinite"/></circle>`;
    s += T(m, H - 24, 'Under the belt: what pipeline.py checks before the next station may start. No agent grades its own work.', { a: 'start', size: 12.5, fill: K.mute, w: 500 });
    return { svg: s, H, W };
  }
  function lineV(W, id) {
    const m = 18, h = 58, step = 86, w = Math.min(176, W * .46), x = m + 22;
    let s = '', y = 64;
    LINE.forEach((nd, i) => {
      const yy = y + i * step;
      if (i < LINE.length - 1) s += arrow(id, `M${x + w / 2} ${yy + h + (nd.k === 'gate' ? 8 : 2)}V${yy + step - 6}`, 'violet');
      s += nd.k === 'gate' ? gate(id, x + w / 2, yy + h / 2, 30, nd.t.toUpperCase(), { size: 11 }) : box(id, x, yy, w, h, nd.t, nd.s, nd.k === 'you' ? 'plain' : nd.k === 'opt' ? 'planned' : 'agent', { size: 13.5, subSize: 10 });
      const c = nd.k === 'gate' ? K.pink : K.lime;
      s += tick(x + w + 14, yy + 22, c) + T(x + w + 32, yy + 26, nd.chk[0], { a: 'start', size: 11.5, mono: 1, w: 700 }) + T(x + w + 32, yy + 43, nd.chk[1], { a: 'start', size: 11.5, mono: 1, fill: K.mute });
    });
    const H = y + LINE.length * step;
    return { svg: frame(id, W, H, 'THE LIT LANE') + `<rect x="${m}" y="60" width="4" height="${H - 90}" rx="2" fill="${K.lime}" opacity=".5"/>` + s, H, W };
  }

  /* 3. Three guards along one slice */
  function layers(W, id = 'ly') {
    const narrow = W < 860; if (!narrow) W = Math.max(W, 1180);
    const m = 30, lab = narrow ? 0 : 200, x0 = m + lab + (narrow ? 14 : 0), x1 = W - m - 14;
    const bands = [{ t: 'Hooks', s: 'before every tool call', c: K.violet, f: K.violetFill }, { t: 'Scripts', s: 'after every stage', c: K.lime, f: K.limeFill }, { t: 'You', s: 'at two gates', c: K.pink, f: K.pinkFill }];
    const bh = narrow ? 112 : 96, gap = 14, top = 92, H = top + 3 * bh + 2 * gap + 34;
    let s = frame(id, W, H, 'THREE GUARDS · ONE SLICE');
    s += arrow(id, `M${x0} ${top - 18}H${x1}`, 'mute', { w: 1.2 }) + T(x1, top - 28, 'one slice, start to ship', { a: 'end', size: 11.5, mono: 1, fill: K.mute });
    const span = (x1 - x0) / 6, sx = i => x0 + span * (i < 1 ? i + .5 : i + 1.5);
    bands.forEach((b, i) => {
      const y = top + i * (bh + gap);
      s += `<rect x="${m}" y="${y}" width="${W - 2 * m}" height="${bh}" rx="12" fill="${b.f}" fill-opacity=".45" stroke="${b.c}" stroke-opacity=".4"/>`;
      s += `<rect x="${m}" y="${y + 14}" width="4" height="${bh - 28}" rx="2" fill="${b.c}" filter="url(#${id}-g)"/>`;
      if (narrow) s += T(m + 18, y + 24, b.t + ' · ' + b.s, { a: 'start', size: 13.5, w: 700, fill: b.c });
      else s += T(m + 22, y + bh / 2 - 2, b.t, { a: 'start', size: 19, w: 700, fill: b.c }) + T(m + 22, y + bh / 2 + 18, b.s, { a: 'start', size: 12, mono: 1, fill: K.mute });
      const cy = y + (narrow ? 68 : bh / 2);
      if (i === 0) {
        const calls = ['Read', 'Write', 'Agent', 'Read', 'Edit', 'Write', 'Grep', 'Agent', 'Write', 'Read', 'Edit', 'Write'];
        const n = narrow ? 5 : calls.length, cw = (x1 - x0) / n, bi = narrow ? 3 : 6;
        for (let k = 0; k < n; k++) {
          const cx = x0 + k * cw + cw / 2, bl = k === bi;
          s += `<rect x="${cx - cw / 2 + 4}" y="${cy - 15}" width="${cw - 8}" height="30" rx="7" fill="${bl ? K.pinkFill : K.bg}" stroke="${bl ? K.pink : K.violet}" stroke-opacity="${bl ? 1 : .55}"/>`;
          s += T(cx, cy + 4.5, bl ? 'BLOCKED' : calls[k], { size: 11.5, w: 700, mono: 1, fill: bl ? K.pink : K.violetHi });
        }
        if (!narrow) s += T(x0 + bi * cw + cw / 2, cy + 33, 'test author tried to search the project root', { size: 11.5, mono: 1, fill: K.pink });
      }
      if (i === 1) {
        ['critic', 'tests', 'implement', 'review'].forEach((st, k) => {
          const nw = (x1 - x0) / 4, x = narrow ? x0 + k * nw + 3 : sx(k) - span / 2 + 6, w = narrow ? nw - 6 : span - 12;
          s += `<rect x="${x}" y="${cy - 16}" width="${w}" height="32" rx="7" fill="${K.bg}" stroke="${K.lime}" stroke-opacity=".6"/>`;
          s += narrow ? T(x + w / 2, cy + 4.5, st === 'implement' ? 'impl.' : st, { size: 11.5, w: 700, mono: 1 }) : tick(x + 12, cy, K.lime) + T(x + 32, cy + 4.5, st, { a: 'start', size: 12.5, w: 700, mono: 1 });
        });
        if (!narrow) s += T(x0, cy + 34, 'scope diff · test lock · red check · suite run · Snyk scan · report parse', { a: 'start', size: 11.5, mono: 1, fill: K.mute });
      }
      if (i === 2) {
        const gs = narrow ? [[x0 + 24, 'Gate 1 · spec'], [x0 + (x1 - x0) / 2 + 24, 'Gate 2 · packet']] : [[sx(0) + span, 'Gate 1 · spec'], [x1 - span * .5, 'Gate 2 · packet']];
        gs.forEach(([gx, t]) => { s += gate(id, gx, cy, narrow ? 17 : 22, '') + T(gx + (narrow ? 26 : -32), cy + 5, t, { a: narrow ? 'start' : 'end', size: 13, w: 700, fill: K.pink }); });
        if (!narrow) s += T((sx(0) + span + x1 - span * .5) / 2, cy + 5, 'approve.sh is the only way through', { size: 11.5, mono: 1, fill: K.mute });
      }
    });
    return { svg: s, H, W };
  }

  /* 4. Autonomy dial: Shapiro's levels 0 to 5, and which lane runs where */
  const LEVELS = [['0', 'Spicy autocomplete', 'you type, it suggests'], ['1', 'Coding intern', 'hand it a chore'], ['2', 'Junior developer', 'pairs on a feature'], ['3', 'Developer as manager', 'you review every diff'], ['4', 'Developer as PM', 'you own spec + outcome'], ['5', 'Dark factory', 'nobody reads the diff']];
  function ladder(W, id = 'ld') {
    const narrow = W < 760; if (!narrow) W = Math.max(W, 1180);
    const m = 30, n = LEVELS.length;
    if (narrow) {
      const rowH = 62; let s = '';
      LEVELS.forEach((L, i) => {
        const y = 70 + i * rowH, bw = 36 + i * 16, c = i >= 3 && i <= 4 ? K.pink : i === 5 ? K.cyan : K.violet;
        s += `<rect x="${m}" y="${y}" width="${bw}" height="${rowH - 14}" rx="8" fill="url(#${id}-lad)" opacity="${.25 + i * .14}"/>` + T(m + 14, y + 31, L[0], { a: 'start', w: 700, size: 18, mono: 1 });
        s += T(m + bw + 14, y + 20, L[1], { a: 'start', w: 700, size: 14, fill: i >= 3 ? c : K.ink }) + T(m + bw + 14, y + 38, L[2], { a: 'start', size: 11, mono: 1, fill: K.mute });
      });
      const H = 70 + n * rowH + 14;
      return { svg: frame(id, W, H, 'AUTONOMY DIAL') + s, H, W };
    }
    const H = 430, base = H - 96, stepW = (W - 2 * m) / n, stepH = (base - 130) / (n + .8);
    let s = frame(id, W, H, 'THE AUTONOMY DIAL · SHAPIRO LEVELS 0–5');
    LEVELS.forEach((L, i) => {
      const x = m + i * stepW, top = base - (i + 1.8) * stepH;
      s += `<rect x="${x}" y="${top}" width="${stepW - 10}" height="${base - top}" rx="10" fill="url(#${id}-lad)" opacity="${.14 + i * .11}"/>`;
      s += `<rect x="${x}" y="${top}" width="${stepW - 10}" height="3" rx="1.5" fill="${i === 5 ? K.cyan : K.violetHi}"/>`;
      s += T(x + 16, top + 40, L[0], { a: 'start', w: 700, size: 30, mono: 1 });
      s += T(x + 2, base + 28, L[1], { a: 'start', w: 700, size: 15 }) + T(x + 2, base + 48, L[2], { a: 'start', size: 11.5, mono: 1, fill: K.mute });
    });
    const x3 = m + 3 * stepW, x5 = m + 5 * stepW - 10, x6 = m + 6 * stepW - 10, yb = base - 5.8 * stepH - 30, yc = base - 6.8 * stepH - 22;
    s += `<path d="M${x3} ${yb + 12}V${yb}H${x5}V${yb + 12}" fill="none" stroke="${K.pink}" stroke-width="2.5" filter="url(#${id}-g)"/>`;
    s += T(x3, yb - 12, 'Lit lane · live', { a: 'start', size: 14, w: 700, fill: K.pink });
    s += `<path d="M${x5 + 10} ${yc + 12}V${yc}H${x6 - 2}V${yc + 12}" fill="none" stroke="${K.cyan}" stroke-width="2.5" stroke-dasharray="6 4"/>`;
    s += T(x6, yc - 12, 'Dark lane · planned, low-risk only', { a: 'end', size: 14, w: 700, fill: K.cyan });
    return { svg: s, H, W };
  }

  /* 5. Existing code: /baseline turns observed behavior into a safety net, with the person deciding */
  function baseline(W, id = 'bl') {
    const narrow = W < 860, m = 30;
    const outs = [['Intended', 'becomes a locked test', 'check'], ['Accidental', 'a known quirk, never protected', 'plain'], ['Unknown', 'parked until you decide', 'planned']];
    if (narrow) {
      let s = '', y = 62; const w = W - 2 * m + 12, x = m - 6;
      s += box(id, x, y, w, 56, 'Existing code', 'and its current tests', 'plain', { left: 1 }); y += 72;
      s += box(id, x, y, w, 56, '/baseline reads it', 'lists behaviors, with evidence', 'agent', { left: 1 }); y += 72;
      s += box(id, x, y, w, 56, 'You classify each one', 'one at a time', 'human', { left: 1 }); y += 72;
      outs.forEach(o => { s += box(id, x, y, w, 52, o[0], o[1], o[2], { left: 1 }); y += 64; });
      return { svg: frame(id, W, y + 10, 'EXISTING CODE') + s, H: y + 10, W };
    }
    W = Math.max(W, 1180);
    const H = 380, cw = 230, X = [m, 340, 640, W - m - 270];
    let s = frame(id, W, H, 'EXISTING CODE · /baseline');
    s += box(id, X[0], 92, cw, 66, 'Existing code', 'and its current tests', 'plain', { left: 1 });
    s += box(id, X[0], 188, cw, 66, 'Failing tests today', 'accepted once, by you', 'plain', { left: 1 });
    s += T(X[0] + 14, 280, 'pipeline/known_failures.json', { a: 'start', size: 11.5, mono: 1, fill: K.mute });
    s += box(id, X[1], 140, cw, 66, '/baseline reads it', 'behaviors, with evidence', 'agent', { left: 1 });
    s += arrow(id, `M${X[0] + cw + 2} 125C${X[1] - 40} 125,${X[1] - 50} 173,${X[1] - 6} 173`, 'violet');
    s += arrow(id, `M${X[1] + cw + 2} 173H${X[2] + 24}`, 'violet');
    const gx = X[2] + 110; s += gate(id, gx, 173, 80, '') + T(gx, 170, 'You', { size: 18, w: 700, fill: K.pink }) + T(gx, 190, 'classify', { size: 12, mono: 1, fill: K.pink });
    s += T(gx, 282, 'one behavior at a time', { size: 11.5, mono: 1, fill: K.pink });
    outs.forEach((o, i) => {
      const y = 82 + i * 82, x = X[3];
      s += arrow(id, `M${gx + 82} 173C${x - 40} 173,${x - 50} ${y + 30},${x - 6} ${y + 30}`, 'pink', { w: 1.5 });
      s += box(id, x, y, 270, 60, o[0], o[1], o[2], { left: 1 });
    });
    s += T(m, H - 30, 'Only intended behavior becomes a characterization test, so a bug never becomes a requirement.', { a: 'start', size: 12.5, fill: K.mute });
    return { svg: s, H, W };
  }

  /* 6. Banner art: three glowing lanes converging on the spine */
  function banner(W, id = 'bn', H = 360) {
    let s = defs(id);
    const x0 = W * .5, sx = W - 150, lanes = [[H * .27, K.pink, 1, K.pinkFill], [H * .5, K.violet, 1, K.violetFill], [H * .73, K.cyan, 0, K.cyanFill]];
    lanes.forEach(([y, c, live, f], li) => {
      s += `<path d="M${x0} ${y}H${sx - 24}" stroke="${c}" stroke-width="2" opacity=".4"${live ? '' : ' stroke-dasharray="6 6"'}/>`;
      for (let k = 0; k < 5; k++) {
        const x = x0 + 24 + k * ((sx - 90 - x0) / 4);
        if (li === 0 && (k === 1 || k === 4)) s += gate(id, x + 22, y, 21, '');
        else s += `<rect x="${x}" y="${y - 17}" width="44" height="34" rx="8" fill="${f}" stroke="${c}" stroke-width="1.6"${live ? '' : ' stroke-dasharray="4 3"'}/>`;
      }
      s += `<circle r="5.5" cx="${x0 + 10 + li * 90}" cy="${y}" fill="${c}" filter="url(#${id}-g)"/>`;
    });
    const sy = H * .14, sh = H * .72;
    s += `<rect x="${sx - 14}" y="${sy}" width="70" height="${sh}" rx="14" fill="${K.limeFill}" stroke="${K.lime}" stroke-width="1.8"/><rect x="${sx - 14}" y="${sy}" width="70" height="${sh}" rx="14" fill="none" stroke="${K.lime}" stroke-width="3" opacity=".5" filter="url(#${id}-g2)"/>`;
    for (let k = 0; k < 6; k++) s += tick(sx + 9, sy + 30 + k * (sh - 50) / 5, K.lime);
    s += arrow(id, `M${sx + 58} ${H / 2}H${sx + 100}`, 'lime', { w: 2.4 });
    return { svg: s, H, W };
  }

  window.FactoryDiagrams = { factory, line, layers, ladder, baseline, banner, K };
  window.mountDiagram = (el, name) => {
    const draw = () => {
      const cw = Math.max(320, el.clientWidth), d = window.FactoryDiagrams[name](cw, name + Math.round(cw));
      el.innerHTML = `<svg viewBox="0 0 ${d.W} ${d.H}" width="${d.W}" height="${d.H}" role="img" aria-label="${esc(el.dataset.label || '')}" font-family="${SANS}" style="width:100%;height:auto;display:block">${d.svg}</svg>`;
    };
    const ro = new ResizeObserver(draw); ro.observe(el); draw();
  };
})();
