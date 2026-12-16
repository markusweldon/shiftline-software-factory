import { useMemo, useState } from 'react';

type Stack = 'python' | 'ts' | 'go';
const STACKS: Record<Stack, { label: string; src: string; tests: string; cmd: string[]; manifests: string[]; read: string[]; testName: string; note: string }> = {
  python: { label: 'Python · pytest', src: 'src', tests: 'tests', cmd: ['python3', '-m', 'pytest', '-q', '-p', 'no:cacheprovider', '--junitxml={junit}', 'tests'],
    manifests: ['pyproject.toml', 'requirements*.txt'], read: ['docs/**', '**/*.pyi'], testName: 'def test_req_001_lowercases_input():', note: 'Works as is. This is the stack the self-test uses.' },
  ts: { label: 'TypeScript · Vitest', src: 'src', tests: 'tests', cmd: ['npx', 'vitest', 'run', '--reporter=junit', '--outputFile={junit}'],
    manifests: ['package.json', 'package-lock.json'], read: ['docs/**', '**/*.d.ts'], testName: "it('REQ-001 lowercases input', () => { … })", note: 'Vitest writes JUnit with --reporter=junit. Put the requirement id in each test name.' },
  go: { label: 'Go · gotestsum', src: 'internal', tests: 'tests', cmd: ['gotestsum', '--junitfile', '{junit}', './...'],
    manifests: ['go.mod', 'go.sum'], read: ['docs/**'], testName: 't.Run("req_001 lowercases input", func(t *testing.T) { … })', note: 'Needs gotestsum on PATH for JUnit output. Put the requirement id in a subtest name.' }
};

const copy = (t: string) => navigator.clipboard?.writeText(t);
const download = (name: string, t: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' })); a.download = name; a.click(); URL.revokeObjectURL(a.href); };

export function Setup() {
  const [stack, setStack] = useState<Stack>('python');
  const [src, setSrc] = useState('');
  const [tests, setTests] = useState('');
  const [scan, setScan] = useState(true);
  const [failOn, setFailOn] = useState('high');
  const [impact, setImpact] = useState(false);
  const [architect, setArchitect] = useState(false);
  const [attempts, setAttempts] = useState(3);
  const [name, setName] = useState('');
  const [idea, setIdea] = useState('');
  const S = STACKS[stack], srcDir = (src || S.src).replace(/\/+$/, ''), testsDir = (tests || S.tests).replace(/\/+$/, '');

  const files = useMemo(() => {
    const cmd = S.cmd.map(c => c === 'tests' ? testsDir : c);
    const config = {
      spec_path: 'specs/SPEC.md', tests_dir: testsDir, src_dir: srcDir, test_command: cmd, test_timeout_s: 300, max_attempts: attempts,
      require_baseline: false, impact_stage: impact, architect_stage: architect, scan_stage: scan,
      ignore_globs: ['pipeline/state.json', 'pipeline/runs/**', 'pipeline/decisions.log', 'pipeline/reports/review_packet.md', 'pipeline/reports/human_feedback.md'],
      allowed_other_subagents: ['Explore', 'Plan'],
      test_author_read_deny: [srcDir + '/**'], test_author_read_allow: S.read,
      architecture_paths: ['docs/architecture.md', 'docs/adr/**'],
      scan_fail_on: failOn, scan_timeout_s: 900,
      scan_tools: [
        { name: 'snyk-code', cmd: ['snyk', 'code', 'test', '--sarif-file-output={sarif}'], scope: 'changed', ok_exit: [0, 1], skip_exit: [3] },
        { name: 'snyk-open-source', cmd: ['snyk', 'test', '--sarif-file-output={sarif}'], scope: 'manifests', ok_exit: [0, 1], skip_exit: [3], manifests: S.manifests }
      ]
    };
    const roles = {
      agents: {
        main: { write: ['specs/**', 'docs/**', '*.md'] },
        'impact-analyst': { stage: 'impact', write: ['pipeline/reports/impact.md'] },
        architect: { stage: 'architect', write: ['docs/architecture.md', 'docs/adr/**', 'pipeline/reports/architect.md'] },
        'requirements-critic': { stage: 'critic', write: ['pipeline/reports/critic.md'] },
        'test-author': { stage: 'tests', write: [testsDir + '/**', 'pipeline/reports/tests.md'] },
        implementer: { stage: 'implement', write: [srcDir + '/**', ...S.manifests, 'pipeline/reports/implement.md'] },
        reviewer: { stage: 'review', write: ['pipeline/reports/review.md'] }
      },
      protected: ['.claude/**', 'CLAUDE.md', 'pipeline/state.json', 'pipeline/roles.json', 'pipeline/config.json', 'pipeline/known_failures.json', 'pipeline/scripts/**', 'pipeline/selftest/**', 'pipeline/decisions.log', 'pipeline/runs/**']
    };
    const spec = `# ${name || 'My project'} specification

## Purpose
${idea || 'One paragraph: who it is for and the problem it solves.'}

## Requirements
Format: \`- REQ-nnn [method] The system shall ...\`. Never reuse an id.

- REQ-001 [test] When <trigger>, the system shall <observable response>.

## Open questions
- Q1: ...
`;
    return { 'pipeline/config.json': JSON.stringify(config, null, 2) + '\n', 'pipeline/roles.json': JSON.stringify(roles, null, 2) + '\n', 'specs/SPEC.md': spec };
  }, [S, srcDir, testsDir, scan, failOn, impact, architect, attempts, name, idea]);
  const [tab, setTab] = useState<keyof typeof files>('pipeline/config.json');

  return (
    <section className="band" id="setup">
      <div className="wrap">
        <p className="kick"><i />Setup</p>
        <h2>Set up Shiftline for your project</h2>
        <p className="lead">Answer a few questions and get the three files Shiftline reads, ready to drop into your repo. Then run <code>/interview</code> in Claude Code to write real requirements, and <code>/pipeline</code> to build them.</p>
        <div className="setupgrid">
          <form className="form" onSubmit={e => e.preventDefault()}>
            <label>Project name<input value={name} onChange={e => setName(e.target.value)} placeholder="Acme billing" /></label>
            <label>What should it do?<textarea rows={2} value={idea} onChange={e => setIdea(e.target.value)} placeholder="One sentence: who it's for and the problem it solves." /></label>
            <fieldset><legend>Stack</legend>
              <div className="seg">{(Object.keys(STACKS) as Stack[]).map(k => <button type="button" key={k} className={k === stack ? 'on' : ''} aria-pressed={k === stack} onClick={() => setStack(k)}>{STACKS[k].label}</button>)}</div>
              <p className="small mute">{S.note}</p>
            </fieldset>
            <div className="row2">
              <label>Source folder<input value={src} onChange={e => setSrc(e.target.value)} placeholder={S.src} /></label>
              <label>Tests folder<input value={tests} onChange={e => setTests(e.target.value)} placeholder={S.tests} /></label>
            </div>
            <fieldset><legend>Optional stations</legend>
              <label className="chk"><input type="checkbox" checked={impact} onChange={e => setImpact(e.target.checked)} />Impact analyst <span className="mute">· for existing code: lists files a slice will touch</span></label>
              <label className="chk"><input type="checkbox" checked={architect} onChange={e => setArchitect(e.target.checked)} />Architect <span className="mute">· writes design records before tests</span></label>
            </fieldset>
            <fieldset><legend>Security gate</legend>
              <label className="chk"><input type="checkbox" checked={scan} onChange={e => setScan(e.target.checked)} />Run Snyk Code and Open Source after the tests pass</label>
              {scan && <label className="inline">Block on findings at or above
                <select value={failOn} onChange={e => setFailOn(e.target.value)}>{['critical', 'high', 'medium', 'low'].map(x => <option key={x}>{x}</option>)}</select></label>}
            </fieldset>
            <label className="inline">Attempts per stage before it escalates to you
              <select value={attempts} onChange={e => setAttempts(+e.target.value)}>{[2, 3, 4, 5].map(x => <option key={x}>{x}</option>)}</select></label>
            <p className="small mute">Name tests after their requirement: <code>{S.testName}</code></p>
          </form>
          <div className="out">
            <div className="tabs" role="tablist">{(Object.keys(files) as (keyof typeof files)[]).map(f => <button key={f} role="tab" aria-selected={f === tab} className={f === tab ? 'on' : ''} onClick={() => setTab(f)}>{f.split('/').pop()}</button>)}</div>
            <pre className="code" tabIndex={0}><code>{files[tab]}</code></pre>
            <div className="outbtns">
              <button className="btn" onClick={() => copy(files[tab])}>Copy</button>
              <button className="btn" onClick={() => download(tab.split('/').pop()!, files[tab])}>Download {tab.split('/').pop()}</button>
              <span className="small mute">save as <code>{tab}</code></span>
            </div>
            <ol className="next small">
              <li>Copy Shiftline into your repo, or run <code>python3 install.py /path/to/project</code>.</li>
              <li>Replace the three files with these.</li>
              {scan && <li>Install and log in to the Snyk CLI: <code>npm i -g snyk && snyk auth</code>.</li>}
              <li>Check the setup: <code>python3 pipeline/selftest/run.py</code>.</li>
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
