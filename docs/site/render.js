// Replays the real demo run (STATUS lines copied verbatim from run1-3.jsonl) into frames, then a GIF.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const OUT = process.argv[2], FR = path.join(OUT, 'frames');
fs.rmSync(FR, { recursive: true, force: true }); fs.mkdirSync(FR, { recursive: true });

const P = 'python3 pipeline/scripts/pipeline.py ';
const E = [
  ['cap', ['critic', 'An agent attacks the spec before anyone writes code']],
  ['cmd', 'claude -p "/pipeline"'],
  ['cmd', P + 'start critic'], ['rail', { critic: 'running' }],
  ['ok', "STATUS: OK started critic attempt 1. Launch subagent 'requirements-critic' with the slice requirements REQ-001,REQ-002,REQ-003, spec specs/SPEC.md, report pipeline/reports/critic.md.", 900],
  ['agent', '● requirements-critic  reviewing the spec in a fresh context…', 1300],
  ['cmd', P + 'finish critic'], ['rail', { critic: 'done', spec_approval: 'awaiting' }],
  ['await', 'STATUS: OK critic done, HIGH_FINDINGS=2. AWAITING HUMAN: spec_approval. Stop and report to the person (report: pipeline/reports/critic.md).', 1600],
  ['note', '# critic.md  [HIGH] order of whitespace replacement and character removal is undefined', 700],
  ['note', '#            [HIGH] "whitespace" is undefined', 1500],
  ['gap'],
  ['cap', ['gate 1', 'Only you open the gate. The spec goes back for a fix']],
  ['human', './pipeline/scripts/approve.sh reject spec_approval --note "Demo operator: spec revised to fix the two HIGH findings (processing order, whitespace definition). Re-run the critic."'],
  ['rail', { critic: 'pending', spec_approval: 'pending' }],
  ['ok', 'STATUS: OK spec_approval rejected, earlier stage reopened', 1100],
  ['gap'],
  ['cmd', P + 'start critic'], ['rail', { critic: 'running' }],
  ['ok', "STATUS: OK started critic attempt 2. Launch subagent 'requirements-critic' with the slice requirements REQ-001,REQ-002,REQ-003,REQ-004,REQ-005, spec specs/SPEC.md, report pipeline/reports/critic.md.", 700],
  ['agent', '● requirements-critic  tracing every example through the stated order…', 1000],
  ['cmd', P + 'finish critic'], ['rail', { critic: 'done', spec_approval: 'awaiting' }],
  ['await', 'STATUS: OK critic done, HIGH_FINDINGS=0. AWAITING HUMAN: spec_approval. Stop and report to the person (report: pipeline/reports/critic.md).', 1300],
  ['human', './pipeline/scripts/approve.sh approve spec_approval --note "Demo operator: critic reports 0 HIGH; MED items accepted for a demo slice."'],
  ['rail', { spec_approval: 'approved' }],
  ['ok', 'STATUS: OK spec_approval approved after 1.0 minutes', 1100],
  ['gap'],
  ['cap', ['tests', 'Tests written from the spec alone, then locked by hash']],
  ['cmd', P + 'start tests'], ['rail', { tests: 'running' }],
  ['agent', '● test-author  writing tests from the spec only (src/ is unreadable)…', 1100],
  ['cmd', P + 'finish tests'], ['rail', { tests: 'done' }],
  ['ok', 'STATUS: OK tests done and locked (3 files). New requirements fail as required, baseline requirements pass. Next: start implement', 1400],
  ['cap', ['implement', 'The script, not the agent, runs the suite']],
  ['cmd', P + 'start implement'], ['rail', { implement: 'running' }],
  ['agent', '● implementer  writing src/slugkit/__init__.py, the only path it may touch…', 1100],
  ['cmd', P + 'finish implement'], ['rail', { implement: 'done' }],
  ['ok', 'STATUS: OK implement verified by script: all slice tests pass, no unexpected failures in the suite. Next: start review', 1400],
  ['cap', ['review', 'A reviewer that skips its report gets sent back']],
  ['cmd', P + 'start review'], ['rail', { review: 'running' }],
  ['agent', '● reviewer  reading the diff with fresh context…', 900],
  ['cmd', P + 'finish review'], ['rail', { review: 'retry' }],
  ['fail', 'STATUS: FAILED review (attempts left 2). Issues:\n  - missing report pipeline/reports/review.md', 1700],
  ['cmd', P + 'start review'], ['rail', { review: 'running' }],
  ['agent', '● reviewer  attempt 2, writing pipeline/reports/review.md…', 900],
  ['cmd', P + 'finish review'], ['rail', { review: 'done', final_approval: 'awaiting' }],
  ['await', 'STATUS: OK review passed. AWAITING HUMAN: final_approval. Stop and report to the person (packet: pipeline/reports/review_packet.md).', 1600],
  ['gap'],
  ['cap', ['gate 2', 'You read the packet and ship it']],
  ['human', './pipeline/scripts/approve.sh approve final_approval --note "Demo operator: packet read, 5/5 requirements pass, reviewer pass with nits."'],
  ['rail', { final_approval: 'approved' }],
  ['ok', 'STATUS: OK final_approval approved after 0.4 minutes', 700],
  ['sum', '5 requirements · 17 tests passing · 0 blockers · about $0.70 of agent time', 4500]
];

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 2 });
  await p.goto('file://' + path.join(__dirname, 'term.html'), { waitUntil: 'networkidle' });
  await p.evaluate(() => document.fonts.ready);
  const st = { lines: [], rail: {}, sum: '', cap: null }, durs = [];
  let n = 0;
  const snap = async ms => { await p.evaluate(s => window.render(s), st); const f = path.join(FR, String(n++).padStart(4, '0') + '.png'); await p.screenshot({ path: f }); durs.push([f, ms]); };
  await snap(600);
  for (const [k, v, ms] of E) {
    if (k === 'rail') { Object.assign(st.rail, v); continue; }
    if (k === 'gap') { st.lines.push({ k: 'gap' }); continue; }
    if (k === 'cap') { st.cap = v; continue; }
    if (k === 'sum') { st.sum = v; await snap(ms); continue; }
    if (k === 'cmd' || k === 'human') {
      const line = { k, t: '', cur: true }; st.lines.push(line);
      const step = k === 'human' ? 16 : 11;
      for (let i = step; i < v.length + step; i += step) { line.t = v.slice(0, i); await snap(45); }
      await snap(k === 'human' ? 450 : 160); line.cur = false; continue;
    }
    st.lines.push({ k, t: v }); await snap(Math.round((ms || 900) * 0.78));
  }
  await b.close();
  const list = durs.map(([f, ms]) => `file '${f}'\nduration ${(ms / 1000).toFixed(3)}`).join('\n') + `\nfile '${durs[durs.length - 1][0]}'\n`;
  fs.writeFileSync(path.join(OUT, 'list.txt'), list);
  const gif = path.join(OUT, 'demo.gif');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'list.txt'),
    '-vf', 'fps=20,scale=1200:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', '-loop', '0', gif]);
  console.log('frames', n, 'seconds', (durs.reduce((a, d) => a + d[1], 0) / 1000).toFixed(1), 'gif bytes', fs.statSync(gif).size);
})();
