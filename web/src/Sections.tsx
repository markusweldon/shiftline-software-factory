import { useEffect, useMemo, useRef, useState } from 'react';
import { Floor } from './Floor';
import { Terminal, type Line } from './parts';
import { FAULTS, REPLAY, type Guard, type SState, type StationId } from './model';

/* ---------- Break it: predict the guard, then run it ---------- */
const GUARDS: { id: Guard; label: string; hint: string }[] = [
  { id: 'hook', label: 'A hook', hint: 'before the tool call' },
  { id: 'script', label: 'The script', hint: 'after the stage' },
  { id: 'you', label: 'You, at a gate', hint: 'human judgment' },
  { id: 'permission', label: 'A permission rule', hint: 'Claude Code settings' }
];

export function BreakIt({ caught, onTry }: { caught: Set<string>; onTry: (faultId: string) => void }) {
  const [guess, setGuess] = useState<Record<string, Guard>>(() => { try { return JSON.parse(localStorage.getItem('shiftline-guesses') || '{}'); } catch { return {}; } });
  useEffect(() => { localStorage.setItem('shiftline-guesses', JSON.stringify(guess)); }, [guess]);
  const right = FAULTS.filter(f => guess[f.id] === f.guard).length, answered = Object.keys(guess).length;
  return (
    <section className="band alt" id="break">
      <div className="wrap">
        <p className="kick"><i />Break it</p>
        <h2>Ten ways an agent goes wrong, and what stops each one</h2>
        <p className="lead">For each fault, guess which guard catches it, then run it in the simulator and watch. Hooks run before each tool call, the script after each stage, and you at the gates.</p>
        <div className="score"><b>{right}</b> of {FAULTS.length} guessed right<span>·</span><b>{caught.size}</b> seen caught in the simulator{answered > 0 && <button className="linkbtn" onClick={() => setGuess({})}>reset guesses</button>}</div>
        <div className="faultgrid">
          {FAULTS.map(f => {
            const g = guess[f.id], ok = g === f.guard;
            return (
              <article key={f.id} className={'fcard' + (g ? (ok ? ' right' : ' wrong') : '')}>
                <p className="kick small">{f.station === 'gate' ? 'at a gate' : f.station} {caught.has(f.id) && <span className="seen">✓ seen caught</span>}</p>
                <h3>{f.title}</h3>
                <p className="small">{f.what}</p>
                {!g ? (
                  <div className="guess" role="group" aria-label={`Which guard catches: ${f.title}?`}>
                    {GUARDS.map(x => <button key={x.id} className="chipbtn" onClick={() => setGuess(s => ({ ...s, [f.id]: x.id }))}>{x.label}<span>{x.hint}</span></button>)}
                  </div>
                ) : (
                  <div className="reveal">
                    <p className={ok ? 'ok' : 'no'}>{ok ? 'Right:' : 'Not quite:'} <b>{f.guardName}</b></p>
                    <p className="small">{f.why}</p>
                  </div>
                )}
                <button className="btn small" onClick={() => onTry(f.id)}>▶ Run it</button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ---------- Replay: the real recorded run ---------- */
export function Replay() {
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(false);
  const t = useRef<number | undefined>(undefined);
  const view = useMemo(() => {
    const lines: Line[] = [], st: Partial<Record<StationId, SState>> = {};
    let cap: [string, string] | undefined, token: StationId | undefined;
    for (let k = 0; k < i; k++) {
      const e = REPLAY[k];
      if (e.cap) cap = e.cap;
      if (e.k) lines.push({ k: e.k, t: e.t ?? '' });
      if (e.st) { Object.assign(st, e.st); token = Object.keys(e.st)[Object.keys(e.st).length - 1] as StationId; }
    }
    return { lines, st, cap, token };
  }, [i]);
  useEffect(() => {
    if (!play) return;
    if (i >= REPLAY.length) { setPlay(false); return; }
    const e = REPLAY[i];
    t.current = window.setTimeout(() => setI(x => x + 1), e.cap ? 300 : e.k === 'cmd' ? 500 : e.k === 'await' || e.k === 'fail' ? 1700 : 1100);
    return () => window.clearTimeout(t.current);
  }, [play, i]);
  return (
    <section className="band" id="replay">
      <div className="wrap">
        <p className="kick"><i />Replay</p>
        <h2>The real run, line by line</h2>
        <p className="lead">This is not simulated. Real Claude Code subagents built a small slug library through the lit lane, and every STATUS line below is the script’s own output. The critic caught a bad spec, and a reviewer that skipped its report was sent back. About $0.70 of agent time.</p>
        <div className="controls">
          <button className="btn primary" onClick={() => { if (i >= REPLAY.length) setI(0); setPlay(p => !p); }}>{play ? '❚❚ Pause' : i >= REPLAY.length ? '↻ Replay' : i ? '▶ Resume' : '▶ Play the real run'}</button>
          <button className="btn" onClick={() => { setPlay(false); setI(x => Math.min(REPLAY.length, x + 1)); }}>Step ›</button>
          <input className="scrub" type="range" min={0} max={REPLAY.length} value={i} onChange={e => { setPlay(false); setI(+e.target.value); }} aria-label="Scrub through the run" />
          {view.cap && <span className="capchip"><b>{view.cap[0]}</b>{view.cap[1]}</span>}
        </div>
        <div className="replaygrid">
          <div className="floorscroll"><Floor states={view.st} lane="lit" token={view.token} onSelect={() => {}} /></div>
          <Terminal lines={view.lines} title="shiftline · lit lane · slugkit · real run" height={300} />
        </div>
      </div>
    </section>
  );
}

/* ---------- Autonomy dial ---------- */
type Who = 'you' | 'agent' | 'script' | 'pair' | 'auto';
const TASKS = ['Write the spec', 'Write the code', 'Write the tests', 'Check the work', 'Ship it'];
const LEVELS: { n: number; name: string; tag: string; who: Who[]; text: string; needs: string; shiftline?: string }[] = [
  { n: 0, name: 'Spicy autocomplete', tag: 'you type, it suggests', who: ['you', 'pair', 'you', 'you', 'you'], text: 'You write every line. The AI finishes your sentences.', needs: 'Nothing beyond your editor.' },
  { n: 1, name: 'Coding intern', tag: 'hand it a chore', who: ['you', 'agent', 'you', 'you', 'you'], text: 'You hand over small, well-defined chores and check everything that comes back.', needs: 'Clear, small tasks.' },
  { n: 2, name: 'Junior developer', tag: 'pairs on a feature', who: ['you', 'pair', 'agent', 'you', 'you'], text: 'The agent pairs with you on whole features. You steer constantly.', needs: 'A good test suite to lean on.' },
  { n: 3, name: 'Developer as manager', tag: 'you review every diff', who: ['you', 'agent', 'agent', 'you', 'you'], text: 'Agents write the code and tests. You read every diff before it merges, which becomes the bottleneck.', needs: 'Time to review everything.' },
  { n: 4, name: 'Developer as PM', tag: 'you own spec + outcome', who: ['you', 'agent', 'agent', 'script', 'you'], text: 'You own the spec and the final decision. Scripts check every stage, so you read a packet instead of every line.', needs: 'Locked tests, script-decided checks, human gates.', shiftline: 'Shiftline’s lit lane, live today' },
  { n: 5, name: 'Dark factory', tag: 'nobody reads the diff', who: ['agent', 'agent', 'agent', 'script', 'auto'], text: 'No human in the loop. The checks have to be strong enough to stand in for a reviewer.', needs: 'Hidden tests, mutation testing, reversible deploys and low-risk work only.', shiftline: 'Shiftline’s dark lane, planned for low-risk work' }
];
const WHO: Record<Who, string> = { you: 'you', agent: 'agent', script: 'script', pair: 'you + AI', auto: 'automatic' };

export function Dial() {
  const [n, setN] = useState(4);
  const L = LEVELS[n];
  return (
    <section className="band alt" id="dial">
      <div className="wrap">
        <p className="kick"><i />Autonomy dial</p>
        <h2>How much do you hand over?</h2>
        <p className="lead">Dan Shapiro’s six levels, from spicy autocomplete to a dark factory. Drag the dial and watch who does what. A good factory doesn’t pick one level: it sets one per lane, by risk.</p>
        <div className="dial">
          <input type="range" min={0} max={5} value={n} onChange={e => setN(+e.target.value)} aria-label="Autonomy level" aria-valuetext={`Level ${n}: ${L.name}`} style={{ ['--p' as string]: `${n * 20}%` }} />
          <div className="ticks">{LEVELS.map(l => <button key={l.n} className={l.n === n ? 'on' : ''} onClick={() => setN(l.n)}>{l.n}</button>)}</div>
        </div>
        <div className="dialgrid">
          <div className="dialcard">
            <p className="kick small">Level {L.n}</p>
            <h3>{L.name}</h3>
            <p className="mono small mute">{L.tag}</p>
            <p>{L.text}</p>
            <p className="lbl">What has to be true</p><p className="small">{L.needs}</p>
            {L.shiftline && <p className={'shiftchip ' + (n === 5 ? 'dark' : 'lit')}>{L.shiftline}</p>}
          </div>
          <div className="who">
            {TASKS.map((t, i) => <div key={t} className={'wrow ' + L.who[i]}><span>{t}</span><b>{WHO[L.who[i]]}</b></div>)}
          </div>
        </div>
      </div>
    </section>
  );
}
