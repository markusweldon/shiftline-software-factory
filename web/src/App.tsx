import { useState } from 'react';
import { Floor } from './Floor';
import { Details } from './parts';
import { Simulator } from './Simulator';
import { BreakIt, Dial, Replay } from './Sections';
import { Setup } from './Setup';
import { FAULTS, SCENARIOS } from './model';

const REPO = 'https://github.com/markusweldon/shiftline-software-factory';
const NAV: [string, string][] = [['floor', 'Factory floor'], ['simulator', 'Simulator'], ['break', 'Break it'], ['replay', 'Real run'], ['dial', 'Autonomy'], ['setup', 'Set up']];

export function App() {
  const [sel, setSel] = useState<string | null>('critic');
  const [preset, setPreset] = useState<{ scenario?: string; faults?: string[]; nonce: number }>({ nonce: 0 });
  const [caught, setCaught] = useState<Set<string>>(new Set());
  const tryFault = (id: string) => {
    const f = FAULTS.find(x => x.id === id)!;
    const sc = f.station === 'gate' || f.id === 'ambiguous' ? 'ratelimit' : 'refund';
    setPreset(p => ({ scenario: SCENARIOS.find(s => s.id === sc)!.id, faults: [id], nonce: p.nonce + 1 }));
  };
  return (
    <>
      <a className="skip" href="#simulator">Skip to the simulator</a>
      <header className="top">
        <a className="brand" href="#top" aria-label="Shiftline Playground, top">
          <svg viewBox="0 0 64 64" width="26" height="26" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#100D1C" /><path d="M12 22h26" stroke="#F472B6" strokeWidth="5" strokeLinecap="round" /><path d="M12 32h26" stroke="#8B5CF6" strokeWidth="5" strokeLinecap="round" /><path d="M12 42h26" stroke="#22D3EE" strokeWidth="5" strokeLinecap="round" strokeDasharray="6 5" /><rect x="42" y="14" width="10" height="36" rx="4" fill="#A3E635" /></svg>
          <span>Shiftline</span><em>playground</em>
        </a>
        <nav aria-label="Sections">{NAV.map(([id, t]) => <a key={id} href={'#' + id}>{t}</a>)}</nav>
        <a className="gh" href={REPO}>GitHub ↗</a>
      </header>

      <main id="top">
        <section className="hero band">
          <div className="wrap herogrid">
            <div>
              <p className="kick"><i />The agentic software factory</p>
              <h1>Shiftline</h1>
              <p className="tag">Lit where it matters, dark where it’s safe. <em>Scripts decide pass and fail.</em> <b>You open the gates.</b></p>
              <p className="lead">Specialist Claude Code agents build software on a staged line. No agent grades its own work: a script checks every hand-off, and risky changes wait for you. This playground lets you run the factory, break it, and see what holds.</p>
              <div className="ctas"><a className="btn primary" href="#simulator">▶ Run a slice</a><a className="btn" href="#break">Try to break it</a></div>
            </div>
            <ul className="stats">
              <li className="v"><b>6</b><span>agent roles, each in a fresh context</span></li>
              <li className="p"><b>2</b><span>human gates on the lit lane</span></li>
              <li className="l"><b>6</b><span>live checks on the verification spine</span></li>
              <li className="c"><b>10</b><span>faults to inject, each caught by a guard</span></li>
            </ul>
          </div>
        </section>

        <section className="band" id="floor">
          <div className="wrap">
            <p className="kick"><i />Factory floor</p>
            <h2>One factory, two lanes, one spine</h2>
            <p className="lead">Every change is routed by risk. Auth, payments, data and public APIs take the lit lane, where you approve the spec and the result. Small, reversible work will take the dark lane and merge on its own. Both lanes pass the same checks. Select anything to learn what it does.</p>
            <div className="floorwrap">
              <div className="floorscroll"><Floor selected={sel ?? undefined} onSelect={id => setSel(id)} onCheck={id => setSel('check:' + id)} /></div>
              <Details sel={sel} onClose={() => setSel(null)} />
            </div>
            <p className="swipe small mute">Swipe the floor sideways to see the whole factory.</p>
            <p className="small mute statusnote"><b>Live today:</b> the lit lane, six spine checks and the Snyk scan gate. <b>Planned, shown dashed:</b> automated intake, the risk router, the dark lane, hidden tests, mutation testing and CI re-verify.</p>
          </div>
        </section>

        <Simulator preset={preset} onCaught={ids => setCaught(c => { const n = new Set(c); ids.forEach(i => n.add(i)); return n; })} />
        <BreakIt caught={caught} onTry={tryFault} />
        <Replay />
        <Dial />
        <Setup />
      </main>

      <footer className="band foot">
        <div className="wrap footgrid">
          <p><b>Shiftline</b> runs in Claude Code with Python’s standard library. This playground simulates it in your browser: no agents run here, and nothing you do leaves the page. The Real run section replays a recorded run verbatim.</p>
          <p><a href={REPO}>Source on GitHub</a> · <a href={REPO + '#readme'}>README</a> · <a href={REPO + '/blob/main/docs/REFERENCE.md'}>Reference</a></p>
        </div>
      </footer>
    </>
  );
}
