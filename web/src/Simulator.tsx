import { useCallback, useEffect, useRef, useState } from 'react';
import { Floor } from './Floor';
import { Details, Terminal, type Line } from './parts';
import { FAULTS, SCENARIOS, run, type CheckId, type Decision, type Ev, type Lane, type SState, type StationId } from './model';

type Phase = 'ready' | 'playing' | 'paused' | 'gate' | 'done';
type Caught = { fault: string; guard: string };

const DELAY: Record<string, number> = { cmd: 420, ok: 820, fail: 1400, await: 900, agent: 900, block: 1500, note: 700, esc: 1600, human: 700, sys: 900, gap: 150 };

export function Simulator({ preset, onCaught }: { preset: { scenario?: string; faults?: string[]; nonce: number }; onCaught: (ids: string[]) => void }) {
  const [scId, setScId] = useState(SCENARIOS[0].id);
  const [faults, setFaults] = useState<Set<string>>(new Set());
  const [phase, setPhase] = useState<Phase>('ready');
  const [lines, setLines] = useState<Line[]>([]);
  const [states, setStates] = useState<Partial<Record<StationId, SState>>>({});
  const [checks, setChecks] = useState<Partial<Record<CheckId, 'pass' | 'fail'>>>({});
  const [lane, setLane] = useState<Lane | undefined>();
  const [token, setToken] = useState<StationId | undefined>();
  const [gate, setGate] = useState<Ev['gate'] | null>(null);
  const [caught, setCaught] = useState<Caught[]>([]);
  const [speed, setSpeed] = useState(1);
  const [sel, setSel] = useState<string | null>(null);
  const gen = useRef<Generator<Ev, void, Decision | undefined> | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const [tick, setTick] = useState(0);
  const lastKind = useRef<string | undefined>(undefined);
  const phaseRef = useRef<Phase>('ready');
  phaseRef.current = phase;
  const sc = SCENARIOS.find(s => s.id === scId)!;

  const reset = useCallback(() => {
    window.clearTimeout(timer.current); gen.current = null;
    setPhase('ready'); setLines([]); setStates({}); setChecks({}); setLane(undefined); setToken(undefined); setGate(null); setCaught([]);
  }, []);

  useEffect(() => {
    if (!preset.nonce) return;
    reset();
    if (preset.scenario) setScId(preset.scenario);
    setFaults(new Set(preset.faults ?? []));
    window.setTimeout(() => start(preset.scenario, new Set(preset.faults ?? [])), 50);
    document.getElementById('simulator')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset.nonce]);

  const apply = (ev: Ev) => {
    if (ev.line) setLines(l => [...l.map(x => ({ ...x, cur: false })), { ...ev.line! }]);
    if (ev.st) setStates(s => ({ ...s, ...ev.st }));
    if (ev.check) setChecks(c => ({ ...c, [ev.check![0]]: ev.check![1] }));
    if (ev.lane) setLane(ev.lane);
    if (ev.token) setToken(ev.token);
    if (ev.caught) { const c = ev.caught; setCaught(x => x.some(y => y.fault === c.fault) ? x : [...x, c]); onCaught([c.fault]); }
  };

  const step = (decision?: Decision): boolean => {
    const g = gen.current; if (!g) return false;
    const r = g.next(decision);
    if (r.done) { setPhase('done'); return false; }
    const ev = r.value;
    apply(ev);
    if (ev.line) lastKind.current = ev.line.k;
    setTick(t => t + 1);
    if (ev.gate) { setGate(ev.gate); setPhase('gate'); return false; }
    if (ev.done) { setPhase('done'); gen.current = null; return false; }
    return true;
  };

  // pace the next step by the kind of the last line printed
  useEffect(() => {
    if (phase !== 'playing') return;
    const last = lastKind.current;
    const ms = (last ? DELAY[last] ?? 600 : 300) / speed;
    timer.current = window.setTimeout(() => { if (phaseRef.current === 'playing') step(); }, ms);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, phase, speed]);

  const start = (scOverride?: string, fOverride?: Set<string>) => {
    const s = SCENARIOS.find(x => x.id === (scOverride ?? scId))!;
    window.clearTimeout(timer.current);
    setLines([]); setStates({}); setChecks({}); setCaught([]); setGate(null); setToken(undefined);
    gen.current = run(s, s.lane, fOverride ?? faults);
    setPhase('playing');
    step();
  };

  const decide = (d: Decision) => { setGate(null); setPhase('playing'); step(d); };
  const toggle = (id: string) => { setFaults(f => { const n = new Set(f); n.has(id) ? n.delete(id) : n.add(id); return n; }); if (phase !== 'ready') reset(); };
  const pick = (id: string) => { setScId(id); if (phase !== 'ready') reset(); };
  const usable = FAULTS.filter(f => sc.lane === 'lit' || f.station !== 'gate');

  return (
    <section className="band" id="simulator">
      <div className="wrap">
        <p className="kick"><i />Simulator</p>
        <h2>Run a slice through the factory</h2>
        <p className="lead">Pick a change. The router sends it down a lane, the stations do their work, and the script checks every hand-off. In the lit lane you open both gates yourself. Add faults to see which guard catches each one.</p>

        <div className="pickers">
          <div>
            <p className="lbl">1 · Pick a change</p>
            <div className="scen" role="radiogroup" aria-label="Change to run">
              {SCENARIOS.map(s => (
                <button key={s.id} role="radio" aria-checked={s.id === scId} className={'sc ' + s.lane + (s.id === scId ? ' on' : '')} onClick={() => pick(s.id)}>
                  <span className={'lanetag ' + s.lane}>{s.lane === 'lit' ? 'lit lane' : 'dark lane'}</span>
                  <b>{s.title}</b>
                  <span className="factors">{s.factors.map(f => <em key={f.label} className={f.risky ? 'risky' : ''}>{f.label}</em>)}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="lbl">2 · Inject faults <span className="mute">(optional)</span></p>
            <div className="faults">
              {usable.map(f => (
                <label key={f.id} className={'fault' + (faults.has(f.id) ? ' on' : '')}>
                  <input type="checkbox" checked={faults.has(f.id)} onChange={() => toggle(f.id)} />
                  <span className="st">{f.station}</span>{f.title}
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="controls">
          {phase === 'ready' || phase === 'done'
            ? <button className="btn primary" onClick={() => start()}>{phase === 'done' ? '↻ Run again' : '▶ Run the slice'}</button>
            : phase === 'playing'
              ? <button className="btn" onClick={() => setPhase('paused')}>❚❚ Pause</button>
              : phase === 'paused' ? <button className="btn primary" onClick={() => setPhase('playing')}>▶ Resume</button> : null}
          {(phase === 'paused') && <button className="btn" onClick={() => step()}>Step ›</button>}
          {phase !== 'ready' && <button className="btn ghost" onClick={reset}>Reset</button>}
          <label className="speed">Speed
            <select value={speed} onChange={e => setSpeed(+e.target.value)}>{[0.5, 1, 2, 4].map(s => <option key={s} value={s}>{s}×</option>)}</select>
          </label>
          <span className={'phase ' + phase}>{{ ready: 'ready', playing: 'running', paused: 'paused', gate: 'waiting for you', done: 'finished' }[phase]}</span>
        </div>

        <div className="floorscroll simfloor"><Floor states={states} checks={checks} lane={lane} token={token} selected={sel ?? undefined} onSelect={id => setSel(id)} onCheck={id => setSel('check:' + id)} /></div>
        <p className="swipe small mute">Swipe the floor sideways to see the whole factory.</p>

        <div className="simgrid">
          <Terminal lines={lines} title={`shiftline · ${sc.lane} lane · ${sc.slug}`} height={360}>
            {gate && (
              <div className="gatebox" role="dialog" aria-label={gate.title}>
                <p className="gt">◆ {gate.title}</p>
                <ul>{gate.body.map(b => <li key={b}>{b}</li>)}</ul>
                <div className="gbtns">
                  <button className="btn pink" onClick={() => decide('approve')} autoFocus>Approve</button>
                  <button className="btn ghost" onClick={() => decide('reject')}>Reject with a note</button>
                </div>
                <p className="small mute">Only you can open this gate. In the real factory you run ./pipeline/scripts/approve.sh.</p>
              </div>
            )}
          </Terminal>
          <div className="sidecol">
          <aside className="caught">
            <p className="lbl">Guards that fired</p>
            {caught.length === 0 ? <p className="small mute">{faults.size ? 'Faults are armed. Run the slice and watch.' : 'No faults armed. Add some above, or try the Break it challenges.'}</p> :
              <ul>{caught.map(c => { const f = FAULTS.find(x => x.id === c.fault); return <li key={c.fault}><b>{c.guard}</b><span>{f?.title}</span></li>; })}</ul>}
            {phase === 'done' && <div className="donebox">{lines.some(l => l.k === 'esc' && l.t.includes('ESCALATED')) && !lines[lines.length - 1].t.startsWith('STATUS: OK') ? 'Escalated to a person. The factory stops rather than guess.' : sc.lane === 'lit' ? 'Shipped. Every check passed and you opened both gates.' : 'Auto-merged. Every check passed; no human was needed.'}</div>}
          </aside>
          <Details sel={sel} onClose={() => setSel(null)} />
          </div>
        </div>
      </div>
    </section>
  );
}
