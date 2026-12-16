import { CHECKS, STATIONS, type CheckId, type Lane, type SState, type StationId } from './model';

export const K = {
  bg: '#07060D', panel: '#100D1C', card: '#17132A', rule: '#2A2445', ink: '#EDE9FE', mute: '#8E86A8', dim: '#5E5778',
  violet: '#8B5CF6', violetHi: '#C4B5FD', violetFill: '#1F1640', lime: '#A3E635', limeFill: '#16210A',
  pink: '#F472B6', pinkFill: '#2A0F22', cyan: '#22D3EE', cyanFill: '#06222A', red: '#FB7185', redFill: '#2A0B12'
};

const W = 1320, H = 620;
const L0 = 336, L1 = 936, litY = 96, litH = 206, darkY = 330, darkH = 176, litMid = litY + 110, darkMid = darkY + 95;
const SX = 974, SW = 172, SY = 74;
const shX = SX + SW + 30, shW = W - 30 - shX, shY = 266;

type Geo = { x: number; y: number; w: number; h: number; gate?: boolean };
export const GEO: Record<StationId, Geo> = (() => {
  const g = {} as Record<StationId, Geo>;
  g.intake = { x: 30, y: 232, w: 130, h: 70 };
  g.router = { x: 178, y: 213, w: 108, h: 108, gate: true };
  const lit: StationId[] = ['spec', 'critic', 'g1', 'tests', 'build', 'review', 'g2'];
  const lw = 72, lg = (L1 - L0 - 36 - lw * 7) / 6;
  lit.forEach((id, i) => { g[id] = { x: L0 + 18 + i * (lw + lg), y: litMid - 33, w: lw, h: 66, gate: id === 'g1' || id === 'g2' }; });
  const dark: StationId[] = ['dspec', 'dtests', 'dbuild', 'dreview', 'merge'];
  const dw = 92, dg = (L1 - L0 - 36 - dw * 5) / 4;
  dark.forEach((id, i) => { g[id] = { x: L0 + 18 + i * (dw + dg), y: darkMid - 29, w: dw, h: 58 }; });
  g.ship = { x: shX, y: shY, w: shW, h: 74 };
  return g;
})();
export const center = (id: StationId) => { const g = GEO[id]; return { x: g.x + g.w / 2, y: g.y + g.h / 2 }; };

const stateColor = (s: SState | undefined, base: string) =>
  s === 'running' ? K.violet : s === 'done' ? K.lime : s === 'fail' ? K.red : s === 'blocked' ? K.red : s === 'await' ? K.pink : base;

function Station({ id, s, sel, onSelect, laneOn }: { id: StationId; s?: SState; sel: boolean; onSelect: (id: StationId) => void; laneOn: boolean }) {
  const st = STATIONS[id], g = GEO[id];
  const planned = !st.live, isGate = !!g.gate;
  const base = id === 'router' || id === 'intake' ? K.dim : st.kind === 'gate' ? K.pink : st.kind === 'dark' ? K.cyan : st.kind === 'check' ? K.lime : K.violet;
  const stroke = stateColor(s, base);
  const fill = s === 'fail' || s === 'blocked' ? K.redFill : s === 'done' ? K.limeFill : st.kind === 'gate' ? K.pinkFill : st.kind === 'dark' ? K.cyanFill : st.kind === 'check' ? K.limeFill : planned ? K.panel : K.violetFill;
  const active = s === 'running' || s === 'await';
  const cx = g.x + g.w / 2, cy = g.y + g.h / 2;
  const dash = planned && !s ? '5 4' : undefined;
  const shape = (extra: Record<string, unknown> = {}) => isGate
    ? <path d={`M${cx} ${cy - g.h / 2 + (id === 'router' ? 0 : 1)}L${cx + g.h / 2} ${cy}L${cx} ${cy + g.h / 2}L${cx - g.h / 2} ${cy}z`} {...extra} />
    : <rect x={g.x} y={g.y} width={g.w} height={g.h} rx={10} {...extra} />;
  const label = id === 'g1' || id === 'g2' ? 'YOU' : st.label;
  return (
    <g className={'stn' + (active ? ' pulse' : '')} role="button" tabIndex={0} aria-label={`${st.label} ${st.sub}: ${s ?? 'idle'}. Show details`}
      onClick={() => onSelect(id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(id); } }}
      opacity={laneOn ? 1 : .35} style={{ cursor: 'pointer' }}>
      {(active || sel) && shape({ fill: 'none', stroke: sel ? K.ink : stroke, strokeWidth: 3, opacity: .6, filter: 'url(#blur)' })}
      {shape({ fill, stroke: sel ? K.ink : stroke, strokeWidth: sel ? 2.4 : 1.7, strokeDasharray: dash })}
      {id === 'router'
        ? <><text x={cx} y={cy - 2} textAnchor="middle" fontSize={13.5} fontWeight={700} fill={s ? K.ink : K.mute}>Risk</text><text x={cx} y={cy + 14} textAnchor="middle" fontSize={13.5} fontWeight={700} fill={s ? K.ink : K.mute}>router</text></>
        : isGate
          ? <text x={cx} y={cy + 4.5} textAnchor="middle" fontSize={12} fontWeight={700} fill={K.pink}>{label}</text>
          : <><text x={cx} y={cy - 3} textAnchor="middle" fontSize={id === 'ship' ? 16 : 13.5} fontWeight={700} fill={planned && !s ? K.mute : K.ink}>{label}</text>
            <text x={cx} y={cy + 14} textAnchor="middle" fontSize={10} fontFamily="var(--mono)" fill={K.mute}>{st.sub}</text></>}
      {(s === 'done' && !isGate) && <path d={`M${g.x + g.w - 16} ${g.y + 10}l3 3l6-7`} fill="none" stroke={K.lime} strokeWidth={2} strokeLinecap="round" />}
      {(s === 'blocked' || s === 'fail') && !isGate && <text x={g.x + g.w - 11} y={g.y + 15} textAnchor="middle" fontSize={12} fontWeight={700} fill={K.red}>✕</text>}
    </g>
  );
}

const Arrow = ({ d, c, dash, w = 1.7 }: { d: string; c: string; dash?: string; w?: number }) => <path d={d} fill="none" stroke={c} strokeWidth={w} strokeDasharray={dash} markerEnd={`url(#m-${c.slice(1)})`} />;

export function Floor({ states = {}, checks = {}, lane, token, selected, onSelect, onCheck }: {
  states?: Partial<Record<StationId, SState>>; checks?: Partial<Record<CheckId, 'pass' | 'fail'>>; lane?: Lane; token?: StationId;
  selected?: string; onSelect: (id: StationId) => void; onCheck?: (id: CheckId) => void;
}) {
  const litOn = lane !== 'dark', darkOn = lane !== 'lit';
  const tok = token ? center(token) : null;
  const colors = [K.violet, K.lime, K.pink, K.cyan, K.mute, K.violetHi];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="floor" role="group" aria-label="The Shiftline factory floor. Select a station or check to see what it does.">
      <defs>
        <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="8" /></filter>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        {colors.map(c => <marker key={c} id={`m-${c.slice(1)}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill={c} /></marker>)}
      </defs>
      {/* lanes */}
      <rect x={L0} y={litY} width={L1 - L0} height={litH} rx={14} fill={K.pinkFill} fillOpacity={lane === 'lit' ? .6 : .3} stroke={K.pink} strokeOpacity={lane === 'lit' ? .9 : .45} strokeWidth={lane === 'lit' ? 2 : 1.4} />
      <text x={L0 + 18} y={litY + 30} fontSize={13} fontWeight={700} fontFamily="var(--mono)" fill={K.pink} letterSpacing={2}>LIT LANE</text>
      <text x={L0 + 112} y={litY + 30} fontSize={12.5} fill={K.mute}>auth · payments · data · public APIs</text>
      <rect x={L1 - 64} y={litY + 15} width={46} height={18} rx={9} fill={K.bg} stroke={K.lime} strokeWidth={1.2} /><text x={L1 - 41} y={litY + 28} textAnchor="middle" fontSize={10.5} fontWeight={700} fontFamily="var(--mono)" fill={K.lime}>LIVE</text>
      <text x={L0 + 18} y={litY + litH - 20} fontSize={11.5} fontFamily="var(--mono)" fill={K.mute}>two human gates · a script verifies every stage · each role in a fresh context</text>
      <rect x={L0} y={darkY} width={L1 - L0} height={darkH} rx={14} fill={K.cyanFill} fillOpacity={lane === 'dark' ? .6 : .3} stroke={K.cyan} strokeOpacity={lane === 'dark' ? .9 : .45} strokeWidth={lane === 'dark' ? 2 : 1.4} strokeDasharray="7 5" />
      <text x={L0 + 18} y={darkY + 30} fontSize={13} fontWeight={700} fontFamily="var(--mono)" fill={K.cyan} letterSpacing={2}>DARK LANE</text>
      <text x={L0 + 124} y={darkY + 30} fontSize={12.5} fill={K.mute}>deps · docs · small reversible fixes</text>
      <rect x={L1 - 92} y={darkY + 15} width={74} height={18} rx={9} fill={K.bg} stroke={K.dim} strokeDasharray="3 3" strokeWidth={1.2} /><text x={L1 - 55} y={darkY + 28} textAnchor="middle" fontSize={10.5} fontWeight={700} fontFamily="var(--mono)" fill={K.mute}>PLANNED</text>
      <text x={L0 + 18} y={darkY + darkH - 20} fontSize={11.5} fontFamily="var(--mono)" fill={K.mute}>same roles, same spine · no gate · every merge is reversible</text>
      {/* wiring */}
      <Arrow d="M162 267H172" c={K.mute} />
      <Arrow d={`M254 233C272 ${litMid},${L0 - 40} ${litMid},${L0 - 6} ${litMid}`} c={K.pink} w={lane === 'lit' ? 2.6 : 1.7} />
      <text x={272} y={litMid - 12} fontSize={12} fontWeight={700} fontFamily="var(--mono)" fill={K.pink}>risky</text>
      <Arrow d={`M254 301C272 ${darkMid},${L0 - 40} ${darkMid},${L0 - 6} ${darkMid}`} c={K.cyan} dash="6 4" w={lane === 'dark' ? 2.6 : 1.7} />
      <text x={272} y={darkMid + 24} fontSize={12} fontWeight={700} fontFamily="var(--mono)" fill={K.cyan}>safe</text>
      {(['spec', 'critic', 'g1', 'tests', 'build', 'review'] as StationId[]).map((id, i, a) => { const g = GEO[id], n = GEO[(['critic', 'g1', 'tests', 'build', 'review', 'g2'] as StationId[])[i]]; return <Arrow key={id + a.length} d={`M${g.x + g.w + 1} ${litMid}H${n.x - 3}`} c={K.violet} w={1.4} />; })}
      {(['dspec', 'dtests', 'dbuild', 'dreview'] as StationId[]).map((id, i) => { const g = GEO[id], n = GEO[(['dtests', 'dbuild', 'dreview', 'merge'] as StationId[])[i]]; return <Arrow key={id} d={`M${g.x + g.w + 2} ${darkMid}H${n.x - 4}`} c={K.cyan} dash="4 3" w={1.4} />; })}
      <Arrow d={`M${L1 + 2} ${litMid}H${SX - 4}`} c={K.pink} />
      <Arrow d={`M${L1 + 2} ${darkMid}H${SX - 4}`} c={K.cyan} dash="6 4" />
      <Arrow d={`M${SX + SW + 2} ${shY + 37}H${shX - 4}`} c={K.lime} />
      <Arrow d={`M${shX + shW / 2} ${shY + 76}V578H95V345`} c={K.violet} dash="7 5" />
      <rect x={(W - 600) / 2} y={565} width={600} height={26} rx={13} fill={K.bg} />
      <text x={W / 2} y={583} textAnchor="middle" fontSize={13} fontWeight={600} fill={K.violetHi}>production signals, failed checks and Snyk findings become new intake</text>
      <rect x={30} y={318} width={130} height={20} rx={10} fill={K.bg} stroke={K.violetHi} strokeWidth={1.2} />
      <text x={95} y={332} textAnchor="middle" fontSize={10.5} fontWeight={700} fontFamily="var(--mono)" fill={K.violetHi}>TODAY: /interview</text>
      {/* spine */}
      <rect x={SX} y={SY} width={SW} height={460} rx={14} fill={K.limeFill} fillOpacity={.5} stroke={K.lime} strokeWidth={1.6} />
      <text x={SX + SW / 2} y={SY + 30} textAnchor="middle" fontSize={12.5} fontWeight={700} fontFamily="var(--mono)" fill={K.lime} letterSpacing={2}>VERIFICATION</text>
      <text x={SX + SW / 2} y={SY + 47} textAnchor="middle" fontSize={12.5} fontWeight={700} fontFamily="var(--mono)" fill={K.lime} letterSpacing={2}>SPINE</text>
      {CHECKS.map((c, i) => {
        const y = SY + 66 + i * 42, r = checks[c.id], sel = selected === 'check:' + c.id;
        const col = r === 'fail' ? K.red : r === 'pass' ? K.lime : c.live ? K.lime : K.dim;
        return (
          <g key={c.id} className={'stn' + (r ? ' flash' : '')} role="button" tabIndex={0} aria-label={`${c.label} check${r ? ': ' + r : ''}. Show details`} style={{ cursor: 'pointer' }}
            onClick={() => onCheck?.(c.id)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onCheck?.(c.id); } }}>
            <rect x={SX + 12} y={y} width={SW - 24} height={32} rx={7} fill={r === 'fail' ? K.redFill : r === 'pass' ? '#1E2E0C' : K.bg} stroke={sel ? K.ink : col} strokeOpacity={c.live || r || sel ? 1 : .9} strokeWidth={sel ? 2 : 1.2} strokeDasharray={c.live ? undefined : '3 3'} />
            {r === 'fail' ? <text x={SX + 30} y={y + 21} textAnchor="middle" fontSize={13} fontWeight={700} fill={K.red}>✕</text>
              : c.live ? <path d={`M${SX + 24} ${y + 16}l4 4l8-9`} fill="none" stroke={K.lime} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
                : <circle cx={SX + 29} cy={y + 16} r={4.5} fill="none" stroke={K.dim} strokeWidth={1.6} />}
            <text x={SX + 44} y={y + 21} fontSize={13} fontWeight={600} fill={c.live || r ? K.ink : K.mute}>{c.label}</text>
          </g>
        );
      })}
      {(Object.keys(GEO) as StationId[]).map(id => <Station key={id} id={id} s={states[id]} sel={selected === id} onSelect={onSelect}
        laneOn={!lane || (STATIONS[id].kind === 'dark' ? darkOn : LITSET.has(id) ? litOn : true)} />)}
      {tok && <circle cx={tok.x} cy={GEO[token!].y - 12} r={6} fill={K.lime} filter="url(#glow)" className="token" style={{ transform: 'translateZ(0)' }} />}
    </svg>
  );
}
const LITSET = new Set<StationId>(['spec', 'critic', 'g1', 'tests', 'build', 'review', 'g2']);
