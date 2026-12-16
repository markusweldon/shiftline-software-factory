import { useEffect, useRef } from 'react';
import { CHECKS, STATIONS, type CheckId, type LineKind, type StationId } from './model';

export type Line = { k: LineKind; t: string; cur?: boolean };

const PREFIX: Partial<Record<LineKind, string>> = { cmd: '$ ', human: 'you ▸ ' };
export function Terminal({ lines, title, height = 340, children }: { lines: Line[]; title: string; height?: number; children?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = ref.current; if (el) el.scrollTop = el.scrollHeight; }, [lines, children]);
  return (
    <div className="term">
      <div className="term-bar"><span className="dots"><i /><i /><i /></span><span className="term-title">{title}</span></div>
      <div className="term-body" ref={ref} style={{ height }} aria-live="polite">
        {lines.length === 0 && <p className="ln note"># press Run to start the slice</p>}
        {lines.map((l, i) => l.k === 'gap' ? <div key={i} className="gap" /> :
          <p key={i} className={'ln ' + l.k}>{PREFIX[l.k] && <b>{PREFIX[l.k]}</b>}{l.t}{l.cur && <span className="cur" />}</p>)}
        {children}
      </div>
    </div>
  );
}

export function Details({ sel, onClose }: { sel: string | null; onClose: () => void }) {
  if (!sel) return (
    <aside className="details empty">
      <p className="kick">Station details</p>
      <p>Select any station, gate or check on the floor to see what it does, which files it may write and what the script checks before the next one starts.</p>
      <ul className="legend">
        <li><i className="sw violet" />agent station</li><li><i className="sw lime" />script check</li>
        <li><i className="sw pink dia" />human gate</li><li><i className="sw cyan" />dark lane</li><li><i className="sw dim" />planned</li>
      </ul>
    </aside>
  );
  if (sel.startsWith('check:')) {
    const c = CHECKS.find(x => x.id === (sel.slice(6) as CheckId))!;
    return (
      <aside className="details">
        <button className="x" onClick={onClose} aria-label="Close details">×</button>
        <p className="kick">Verification spine · {c.live ? <span className="live">live</span> : <span className="plan">planned</span>}</p>
        <h3>{c.label}</h3><p>{c.what}</p>
        <p className="mono small">Decided by pipeline/scripts/pipeline.py, never by an agent.</p>
      </aside>
    );
  }
  const s = STATIONS[sel as StationId];
  return (
    <aside className="details">
      <button className="x" onClick={onClose} aria-label="Close details">×</button>
      <p className="kick">{s.kind === 'gate' ? 'Human gate' : s.kind === 'dark' ? 'Dark lane' : 'Station'} · {s.live ? <span className="live">live</span> : <span className="plan">planned</span>}</p>
      <h3>{s.kind === 'gate' ? s.sub.replace('gate', 'Gate') : s.label}{s.role && <span className="role"> {s.role}</span>}</h3>
      <p>{s.what}</p>
      {s.writes && <><p className="lbl">May write</p><p className="chips">{s.writes.map(w => <code key={w}>{w}</code>)}</p></>}
      {s.reads && <><p className="lbl">May read</p><p className="small">{s.reads}</p></>}
      {s.checks && <><p className="lbl">{s.kind === 'gate' ? 'Enforced' : 'Checked before the next station'}</p><ul className="ticks">{s.checks.map(c => <li key={c}>{c}</li>)}</ul></>}
    </aside>
  );
}
