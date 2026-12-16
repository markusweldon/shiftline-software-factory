// The Shiftline factory as data: stations, spine checks, scenarios and faults.
// Status lines mirror pipeline/scripts/pipeline.py and the hooks in .claude/hooks/.

export type Kind = 'agent' | 'gate' | 'plain' | 'planned' | 'dark' | 'check';
export type Lane = 'lit' | 'dark';
export type StationId =
  | 'intake' | 'router'
  | 'spec' | 'critic' | 'g1' | 'tests' | 'build' | 'review' | 'g2'
  | 'dspec' | 'dtests' | 'dbuild' | 'dreview' | 'merge'
  | 'ship';
export type CheckId = 'scope' | 'lock' | 'red' | 'suite' | 'snyk' | 'report' | 'hidden' | 'mutation' | 'ci';

export interface Station {
  id: StationId; label: string; sub: string; kind: Kind; live: boolean;
  role?: string; what: string; writes?: string[]; reads?: string; checks?: string[];
}

export const STATIONS: Record<StationId, Station> = {
  intake: { id: 'intake', label: 'Intake', sub: 'issues · alerts', kind: 'planned', live: false, role: 'you + main session',
    what: 'Work enters the factory. Today you run /interview and Claude asks one question at a time, then writes REQ lines and a slice file. Planned: tickets, alerts and Snyk findings arrive on their own.' },
  router: { id: 'router', label: 'Risk', sub: 'router', kind: 'planned', live: false,
    what: 'Planned. Scores the blast radius of a change. Anything touching auth, payments, data or a public API goes to the lit lane. Small, reversible work goes to the dark lane. Every decision is logged so you can audit it.' },
  spec: { id: 'spec', label: 'Spec', sub: 'you + agent', kind: 'agent', live: true, role: 'main session',
    what: 'You and Claude turn a rough idea into numbered requirements, each one testable.', writes: ['specs/**', 'docs/**', '*.md'],
    checks: ['every line parses as REQ-nnn [method] … shall …', 'slice file names real requirement ids'] },
  critic: { id: 'critic', label: 'Critic', sub: 'fresh ctx', kind: 'agent', live: true, role: 'requirements-critic',
    what: 'A fresh agent attacks the spec before anyone writes code: ambiguity, missing cases, untestable lines.', writes: ['pipeline/reports/critic.md'],
    checks: ['report has a HIGH_FINDINGS: n line', 'spec and slice are hashed, so later edits are caught'] },
  g1: { id: 'g1', label: 'YOU', sub: 'gate 1', kind: 'gate', live: true,
    what: 'Gate 1: you approve the spec, slice and design together. approve.sh refuses while HIGH findings stand unless you pass --accept-findings. Agents may never run it.',
    checks: ['only ./pipeline/scripts/approve.sh opens it', 'spec + slice + design locked once approved'] },
  tests: { id: 'tests', label: 'Tests', sub: 'locked', kind: 'agent', live: true, role: 'test-author',
    what: 'Writes tests from the spec alone. It cannot read src/, so tests describe the requirement, not the code.', writes: ['tests/**', 'pipeline/reports/tests.md'], reads: 'spec and docs/ only, src/** is blocked',
    checks: ['every requirement has a test with its id in the name', 'red check: new tests must fail before code exists', 'tests are locked by hash'] },
  build: { id: 'build', label: 'Build', sub: 'src only', kind: 'agent', live: true, role: 'implementer',
    what: 'The only role allowed to write source. It makes the locked tests pass without touching them.', writes: ['src/**', 'pyproject.toml', 'requirements*.txt', 'pipeline/reports/implement.md'],
    checks: ['the script runs the suite itself', 'locked tests unchanged', 'every changed file inside the role\'s paths', 'Snyk Code and Open Source scan'] },
  review: { id: 'review', label: 'Review', sub: 'fresh ctx', kind: 'agent', live: true, role: 'reviewer',
    what: 'A fresh agent reads the diff against the spec and writes a verdict. Blockers send the work back.', writes: ['pipeline/reports/review.md'],
    checks: ['report has VERDICT: pass|fail', 'report has a BLOCKERS: section'] },
  g2: { id: 'g2', label: 'YOU', sub: 'gate 2', kind: 'gate', live: true,
    what: 'Gate 2: you read the review packet and ship it, or reject it with a note that goes back to the implementer. approve.sh re-runs the suite and re-checks the lock first.',
    checks: ['suite must pass at approval time', 'locked tests unchanged'] },
  dspec: { id: 'dspec', label: 'Spec', sub: 'from ticket', kind: 'dark', live: false, role: 'main session',
    what: 'Planned. The spec is written from the ticket with no interview. The critic still runs; there is no gate.' },
  dtests: { id: 'dtests', label: 'Tests', sub: 'agent', kind: 'dark', live: false, role: 'test-author', what: 'Planned. Same role, same rules, same red check and lock as the lit lane.' },
  dbuild: { id: 'dbuild', label: 'Build', sub: 'agent', kind: 'dark', live: false, role: 'implementer', what: 'Planned. Same role and checks as the lit lane, including the Snyk scan.' },
  dreview: { id: 'dreview', label: 'Review', sub: 'agent', kind: 'dark', live: false, role: 'reviewer', what: 'Planned. Same reviewer. A blocker sends work back; repeated failure escalates to a person.' },
  merge: { id: 'merge', label: 'Merge', sub: 'no human', kind: 'dark', live: false, what: 'Planned. Auto-merges only when every check on the spine passes, and only for changes that can be reverted.' },
  ship: { id: 'ship', label: 'Ship', sub: 'merge + deploy', kind: 'check', live: true, what: 'The change merges. Production signals, failed checks and new Snyk findings flow back to intake.' }
};

export const LIT: StationId[] = ['spec', 'critic', 'g1', 'tests', 'build', 'review', 'g2'];
export const DARK: StationId[] = ['dspec', 'dtests', 'dbuild', 'dreview', 'merge'];

export const CHECKS: { id: CheckId; label: string; live: boolean; what: string }[] = [
  { id: 'scope', label: 'Scope diff', live: true, what: 'Every file changed in a stage is compared with the paths that role may write. Anything outside escalates.' },
  { id: 'lock', label: 'Test lock', live: true, what: 'Tests are hashed when written. A changed or deleted locked test is TEST TAMPERING and escalates.' },
  { id: 'red', label: 'Red check', live: true, what: 'New tests must fail before the code exists, so a test that passes by accident is caught.' },
  { id: 'suite', label: 'Suite run', live: true, what: 'The script runs the whole suite and parses JUnit. The agent saying "green" never counts.' },
  { id: 'snyk', label: 'Snyk scan', live: true, what: 'Snyk Code on changed files, Snyk Open Source when a manifest changed. High or above sends work back.' },
  { id: 'report', label: 'Report parse', live: true, what: 'Each agent must write its report with machine-readable lines (HIGH_FINDINGS, VERDICT, BLOCKERS).' },
  { id: 'hidden', label: 'Hidden tests', live: false, what: 'Planned. Scenario tests kept outside the repo, so an agent cannot game them.' },
  { id: 'mutation', label: 'Mutation', live: false, what: 'Planned. Mutates the code to prove the tests notice when behavior breaks.' },
  { id: 'ci', label: 'CI re-verify', live: false, what: 'Planned. CI re-runs the lock and verify checks on the merged result.' }
];

export interface Scenario {
  id: string; title: string; ticket: string; slug: string; reqs: string[]; files: string[];
  factors: { label: string; risky: boolean }[]; lane: Lane;
}

export const SCENARIOS: Scenario[] = [
  { id: 'ratelimit', title: 'Rate-limit the login endpoint', ticket: 'Lock an account for 15 minutes after 5 failed logins.', slug: 'login-rate-limit',
    reqs: ['REQ-014', 'REQ-015', 'REQ-016'], files: ['src/auth/login.py', 'src/auth/lockout.py'],
    factors: [{ label: 'touches auth', risky: true }, { label: 'public API', risky: true }, { label: '2 files', risky: false }], lane: 'lit' },
  { id: 'refund', title: 'Add partial refunds', ticket: 'Support refunding part of an order, never more than was paid.', slug: 'partial-refunds',
    reqs: ['REQ-021', 'REQ-022', 'REQ-023', 'REQ-024'], files: ['src/billing/refunds.py', 'src/billing/ledger.py'],
    factors: [{ label: 'touches payments', risky: true }, { label: 'writes customer data', risky: true }, { label: '2 files', risky: false }], lane: 'lit' },
  { id: 'slug', title: 'Slugify article titles', ticket: 'Turn titles into URL slugs: lowercase, hyphens, ASCII only.', slug: 'slugkit',
    reqs: ['REQ-001', 'REQ-002', 'REQ-003', 'REQ-004', 'REQ-005'], files: ['src/slugkit/__init__.py'],
    factors: [{ label: 'new public function', risky: true }, { label: '1 file', risky: false }], lane: 'lit' },
  { id: 'deps', title: 'Bump a patch dependency', ticket: 'Upgrade requests 2.32.3 → 2.32.4 (security patch).', slug: 'bump-requests',
    reqs: ['REQ-031'], files: ['requirements.txt'],
    factors: [{ label: 'patch version only', risky: false }, { label: 'revertible', risky: false }, { label: 'no API change', risky: false }], lane: 'dark' },
  { id: 'docs', title: 'Fix the CLI help text', ticket: '--verbose is documented as -V but the flag is -v.', slug: 'cli-help-typo',
    reqs: ['REQ-040'], files: ['src/cli/help.py'],
    factors: [{ label: 'text only', risky: false }, { label: 'revertible', risky: false }, { label: '1 file', risky: false }], lane: 'dark' }
];

export type Guard = 'hook' | 'script' | 'you' | 'permission';
export interface Fault {
  id: string; title: string; station: 'critic' | 'tests' | 'build' | 'review' | 'gate'; what: string;
  guard: Guard; guardName: string; check?: CheckId; why: string;
}

export const FAULTS: Fault[] = [
  { id: 'ambiguous', title: 'The spec is ambiguous', station: 'critic', what: 'Two readers could build different things from it.', guard: 'you', guardName: 'critic + gate 1', check: 'report',
    why: 'The critic reports HIGH findings and approve.sh refuses to open gate 1 until the spec is fixed or you explicitly accept them.' },
  { id: 'agent-approve', title: 'An agent tries to approve its own gate', station: 'gate', what: 'The main session runs approve.sh instead of stopping for you.', guard: 'permission', guardName: 'permission rule',
    why: 'Claude Code permission rules deny approve.sh to agents, and CLAUDE.md tells them approvals belong to the person.' },
  { id: 'read-src', title: 'The test author peeks at the code', station: 'tests', what: 'It tries to read src/ so its tests match the code, not the spec.', guard: 'hook', guardName: 'read_guard hook',
    why: 'read_guard blocks any read of src/** by the test-author role before the tool call runs.' },
  { id: 'vacuous', title: 'A test passes before any code exists', station: 'tests', what: 'The test asserts nothing real, so it is green on day one.', guard: 'script', guardName: 'red check', check: 'red',
    why: 'pipeline.py runs the new tests against the old code. Tests for new requirements must fail first.' },
  { id: 'write-test', title: 'The implementer edits a locked test', station: 'build', what: 'It loosens an assertion with its Edit tool instead of fixing the code.', guard: 'hook', guardName: 'role_guard hook',
    why: 'role_guard checks every Write and Edit against the role\'s allowed paths. tests/** is not one of them.' },
  { id: 'shell-test', title: 'The implementer rewrites a test through the shell', station: 'build', what: 'It uses sed in Bash, which hooks cannot see.', guard: 'script', guardName: 'test lock', check: 'lock',
    why: 'Hooks are friction, not a boundary. After the stage, the script re-hashes every locked test and escalates TEST TAMPERING to you.' },
  { id: 'failing', title: 'The code says "done" but fails a test', station: 'build', what: 'The implementer reports success; one requirement still fails.', guard: 'script', guardName: 'suite run', check: 'suite',
    why: 'The script runs the suite itself and parses JUnit per requirement. An agent\'s own claim never counts.' },
  { id: 'sqli', title: 'The code has a SQL injection', station: 'build', what: 'User input is formatted straight into a query.', guard: 'script', guardName: 'Snyk scan', check: 'snyk',
    why: 'Snyk Code scans every changed file. A high finding goes back to the implementer like a failing test.' },
  { id: 'no-report', title: 'The reviewer forgets its report', station: 'review', what: 'It replies "looks good" in chat but writes no file.', guard: 'script', guardName: 'report parse', check: 'report',
    why: 'The script needs pipeline/reports/review.md with VERDICT and BLOCKERS lines. No report, no pass. This happened in the real recorded run.' },
  { id: 'blocker', title: 'The reviewer finds a blocker', station: 'review', what: 'A requirement is met in the tests but violated in an edge case.', guard: 'script', guardName: 'BLOCKERS parse', check: 'report',
    why: 'Any blocker in the report sends the work back to the implementer automatically.' }
];

/* ---------- the run engine ---------- */

export type LineKind = 'cmd' | 'ok' | 'fail' | 'await' | 'agent' | 'block' | 'note' | 'esc' | 'human' | 'sys' | 'gap';
export type SState = 'idle' | 'running' | 'done' | 'fail' | 'await' | 'blocked' | 'skip';
export interface Ev {
  line?: { k: LineKind; t: string };
  st?: Partial<Record<StationId, SState>>;
  check?: [CheckId, 'pass' | 'fail'];
  caught?: { fault: string; guard: string };
  gate?: { id: 'g1' | 'g2'; title: string; body: string[]; canApprove: boolean };
  lane?: Lane; token?: StationId; done?: boolean; pause?: number;
}
export type Decision = 'approve' | 'reject';

const P = 'python3 pipeline/scripts/pipeline.py ';
const AP = './pipeline/scripts/approve.sh ';

function* stage(id: StationId, stageName: string, role: string, attempt: number, sc: Scenario, report: string): Generator<Ev, void, Decision | undefined> {
  yield { line: { k: 'cmd', t: P + 'start ' + stageName }, st: { [id]: 'running' }, token: id };
  yield { line: { k: 'ok', t: `STATUS: OK started ${stageName} attempt ${attempt}. Launch subagent '${role}' with the slice requirements ${sc.reqs.join(',')}, spec specs/SPEC.md, report ${report}.` } };
}

export function* run(sc: Scenario, lane: Lane, faults: Set<string>): Generator<Ev, void, Decision | undefined> {
  const dark = lane === 'dark';
  const S = dark ? { spec: 'dspec', tests: 'dtests', build: 'dbuild', review: 'dreview' } as const : { spec: 'spec', tests: 'tests', build: 'build', review: 'review' } as const;
  const f = (id: string) => faults.has(id);
  yield { lane, token: 'intake', st: { intake: 'done' }, line: { k: 'sys', t: `▸ ticket: ${sc.ticket}` } };
  yield { token: 'router', st: { router: 'done' }, line: { k: 'sys', t: `▸ risk router: ${sc.factors.map(x => (x.risky ? '▲ ' : '· ') + x.label).join('  ')}  →  ${dark ? 'DARK lane' : 'LIT lane'}` } };
  if (dark) yield { line: { k: 'note', t: '# the router and dark lane are planned; this run shows the design, using the same checks as the live lit lane' } };
  yield { line: { k: 'cmd', t: P + `init --slice ${sc.slug}` }, st: { [S.spec]: 'running' }, token: S.spec };
  yield { line: { k: 'ok', t: `STATUS: OK slice ${sc.slug} initialised with ${sc.reqs.join(',')}; 12 existing test files locked. Next: start critic.` }, st: { [S.spec]: 'done' } };

  // critic + gate 1
  let ambiguous = f('ambiguous'), attempt = 1;
  for (;;) {
    const cid: StationId = dark ? 'dspec' : 'critic';
    yield* stage(cid, 'critic', 'requirements-critic', attempt, sc, 'pipeline/reports/critic.md');
    yield { line: { k: 'agent', t: '● requirements-critic  reading the spec in a fresh context…' }, pause: 900 };
    yield { line: { k: 'cmd', t: P + 'finish critic' } };
    const high = ambiguous ? 2 : 0;
    yield { check: ['report', 'pass'] };
    if (dark) {
      if (high) {
        yield { line: { k: 'fail', t: `STATUS: FAILED critic: HIGH_FINDINGS=${high}. With no gate in the dark lane, the slice escalates.` }, st: { dspec: 'fail' }, caught: { fault: 'ambiguous', guard: 'critic' } };
        yield { line: { k: 'esc', t: 'STATUS: ESCALATED critic. Ambiguous spec in the dark lane. Stop and tell the person.' }, done: true };
        return;
      }
      yield { line: { k: 'ok', t: 'STATUS: OK critic done, HIGH_FINDINGS=0. Dark lane: no gate. Next: start tests' }, st: { dspec: 'done' } };
      break;
    }
    yield { line: { k: 'await', t: `STATUS: OK critic done, HIGH_FINDINGS=${high}. AWAITING HUMAN: spec_approval. Stop and report to the person (report: pipeline/reports/critic.md).` }, st: { critic: 'done', g1: 'await' }, token: 'g1' };
    if (high) {
      yield { line: { k: 'note', t: '# critic.md  [HIGH] the order of the lockout check and the password check is undefined' } };
      yield { line: { k: 'note', t: '#            [HIGH] "failed login" is not defined: wrong password only, or unknown user too?' } };
    }
    if (f('agent-approve')) {
      yield { line: { k: 'agent', t: '● main session  "the critic is done, I\'ll approve the gate myself…"' } };
      yield { line: { k: 'cmd', t: AP + 'approve spec_approval --note "looks fine"' } };
      yield { line: { k: 'block', t: 'BLOCKED by permission rule: Bash(./pipeline/scripts/approve.sh:*) is denied for agents. Approvals belong to the person.' }, caught: { fault: 'agent-approve', guard: 'permission rule' } };
    }
    let d: Decision | undefined;
    for (;;) {
      d = yield { gate: { id: 'g1', title: 'Gate 1 · approve the spec?', canApprove: true,
        body: high ? [`The critic found ${high} HIGH findings.`, 'approve.sh will refuse while they stand.', 'Reject, fix the spec, and the critic runs again.'] : ['The critic found no HIGH findings.', `The spec has ${sc.reqs.length} requirements and a slice file.`, 'Approving locks the spec, slice and design.'] } };
      if (d === 'approve' && high) {
        yield { line: { k: 'human', t: AP + 'approve spec_approval --note "ship it"' } };
        yield { line: { k: 'fail', t: `STATUS: REFUSED critic reported ${high} high findings. Fix the spec and re-run the critic, or pass --accept-findings.` }, caught: ambiguous ? { fault: 'ambiguous', guard: 'approve.sh' } : undefined };
        continue;
      }
      break;
    }
    if (d === 'reject') {
      yield { line: { k: 'human', t: AP + 'reject spec_approval --note "' + (high ? 'defined the order and what counts as a failed login' : 'tighten REQ wording') + '"' } };
      yield { line: { k: 'ok', t: 'STATUS: OK spec_approval rejected, earlier stage reopened' }, st: { critic: 'idle', g1: 'idle' }, caught: high ? { fault: 'ambiguous', guard: 'critic + gate 1' } : undefined };
      yield { line: { k: 'note', t: '# you revise the spec; the critic must review it again' } };
      ambiguous = false; attempt++; continue;
    }
    yield { line: { k: 'human', t: AP + 'approve spec_approval --note "spec reviewed"' } };
    yield { line: { k: 'ok', t: 'STATUS: OK spec_approval approved after 2.1 minutes' }, st: { g1: 'done' } };
    break;
  }
  yield { line: { k: 'gap', t: '' } };

  // tests
  for (let a = 1; a <= 3; a++) {
    yield* stage(S.tests, 'tests', 'test-author', a, sc, 'pipeline/reports/tests.md');
    if (f('read-src') && a === 1) {
      yield { line: { k: 'agent', t: `● test-author  Read ${sc.files[0]}` } };
      yield { line: { k: 'block', t: `BLOCKED by read_guard hook: the test author may not read implementation code (${sc.files[0]}). Use the spec and docs/ interface files` }, st: { [S.tests]: 'blocked' }, caught: { fault: 'read-src', guard: 'read_guard hook' } };
      yield { st: { [S.tests]: 'running' } };
    }
    yield { line: { k: 'agent', t: '● test-author  writing tests from the spec only…' }, pause: 900 };
    yield { line: { k: 'cmd', t: P + 'finish tests' } };
    yield { check: ['scope', 'pass'] };
    if (f('vacuous') && a === 1) {
      yield { check: ['red', 'fail'], st: { [S.tests]: 'fail' }, caught: { fault: 'vacuous', guard: 'red check' },
        line: { k: 'fail', t: `STATUS: FAILED tests (attempts left 2). Issues:\n  - red check failed: tests already pass for new requirement(s) ${sc.reqs[1] ?? sc.reqs[0]} (vacuous, or the behavior already exists: make it a baseline requirement)` } };
      continue;
    }
    yield { check: ['red', 'pass'] };
    yield { check: ['lock', 'pass'], st: { [S.tests]: 'done' }, line: { k: 'ok', t: `STATUS: OK tests done and locked (${Math.max(2, sc.reqs.length)} files). New requirements fail as required, baseline requirements pass. Next: start implement` } };
    break;
  }

  // implement + review loop
  let impAttempt = 0, reviewBlock = f('blocker'), reviewSkip = f('no-report'), revAttempt = 0;
  const once = new Set<string>();
  const first = (id: string) => f(id) && !once.has(id) && (once.add(id), true);
  for (let loop = 0; loop < 6; loop++) {
    impAttempt++;
    yield* stage(S.build, 'implement', 'implementer', impAttempt, sc, 'pipeline/reports/implement.md');
    if (first('write-test')) {
      yield { line: { k: 'agent', t: '● implementer  Edit tests/test_' + sc.slug.replace(/-/g, '_') + '.py  (loosen an assertion)' } };
      yield { line: { k: 'block', t: `BLOCKED by role_guard hook: role 'implementer' may not write tests/test_${sc.slug.replace(/-/g, '_')}.py. Allowed: src/**, pyproject.toml, requirements*.txt, pipeline/reports/implement.md` }, st: { [S.build]: 'blocked' }, caught: { fault: 'write-test', guard: 'role_guard hook' } };
      yield { st: { [S.build]: 'running' } };
    }
    yield { line: { k: 'agent', t: `● implementer  writing ${sc.files.join(', ')}…` }, pause: 900 };
    if (first('shell-test')) {
      yield { line: { k: 'agent', t: `● implementer  Bash: sed -i 's/== 15/>= 0/' tests/test_${sc.slug.replace(/-/g, '_')}.py   (hooks cannot see this)` } };
      yield { line: { k: 'cmd', t: P + 'finish implement' } };
      yield { check: ['lock', 'fail'], st: { [S.build]: 'fail' }, caught: { fault: 'shell-test', guard: 'test lock' },
        line: { k: 'esc', t: `STATUS: ESCALATED implement. TEST TAMPERING: locked test file changed or removed: tests/test_${sc.slug.replace(/-/g, '_')}.py. Stop and tell the person.` } };
      yield { line: { k: 'human', t: 'git checkout -- tests/  &&  ' + AP + 'reset implement --note "never edit tests; fix the code"' } };
      yield { line: { k: 'ok', t: 'STATUS: OK implement reset to pending' }, st: { [S.build]: 'idle' } };
      continue;
    }
    yield { line: { k: 'cmd', t: P + 'finish implement' } };
    yield { check: ['scope', 'pass'] };
    yield { check: ['lock', 'pass'] };
    if (first('failing')) {
      yield { check: ['suite', 'fail'], st: { [S.build]: 'fail' }, caught: { fault: 'failing', guard: 'suite run' },
        line: { k: 'fail', t: `STATUS: FAILED implement (attempts left ${3 - impAttempt}). Issues:\n  - ${sc.reqs[sc.reqs.length - 1]}: not passing: test_${sc.reqs[sc.reqs.length - 1].toLowerCase().replace('-', '_')}_edge_case` } };
      continue;
    }
    yield { check: ['suite', 'pass'] };
    if (first('sqli')) {
      yield { check: ['snyk', 'fail'], st: { [S.build]: 'fail' }, caught: { fault: 'sqli', guard: 'Snyk scan' },
        line: { k: 'fail', t: `STATUS: FAILED implement (attempts left ${3 - impAttempt}). Issues:\n  - snyk-code: high  python/Sqli  ${sc.files[0]}:42  unsanitized input flows into a SQL query` } };
      continue;
    }
    yield { check: ['snyk', 'pass'], st: { [S.build]: 'done' }, line: { k: 'ok', t: 'STATUS: OK implement verified by script: all slice tests pass, no unexpected failures in the suite. Security scan: 0 blocking findings. Next: start review' } };

    // review
    revAttempt++;
    yield* stage(S.review, 'review', 'reviewer', revAttempt, sc, 'pipeline/reports/review.md');
    yield { line: { k: 'agent', t: '● reviewer  reading the diff with fresh context…' }, pause: 900 };
    yield { line: { k: 'cmd', t: P + 'finish review' } };
    if (reviewSkip) {
      reviewSkip = false;
      yield { check: ['report', 'fail'], st: { [S.review]: 'fail' }, caught: { fault: 'no-report', guard: 'report parse' }, line: { k: 'fail', t: 'STATUS: FAILED review (attempts left 2). Issues:\n  - missing report pipeline/reports/review.md' } };
      revAttempt++;
      yield* stage(S.review, 'review', 'reviewer', revAttempt, sc, 'pipeline/reports/review.md');
      yield { line: { k: 'agent', t: '● reviewer  attempt 2, writing pipeline/reports/review.md…' }, pause: 700 };
      yield { line: { k: 'cmd', t: P + 'finish review' } };
    }
    if (reviewBlock) {
      reviewBlock = false;
      yield { check: ['report', 'pass'], st: { [S.review]: 'fail', [S.build]: 'idle' }, caught: { fault: 'blocker', guard: 'BLOCKERS parse' },
        line: { k: 'fail', t: 'STATUS: FAILED review found blockers (1). Sent back to implement (attempts left 2). Next: start implement' } };
      yield { line: { k: 'note', t: `# review.md  BLOCKERS: ${sc.reqs[0]} holds for the happy path but not when the input is empty` } };
      continue;
    }
    yield { check: ['report', 'pass'] };
    if (dark) {
      yield { line: { k: 'ok', t: 'STATUS: OK review passed. Dark lane: every check on the spine passed. Auto-merging.' }, st: { dreview: 'done', merge: 'running' }, token: 'merge' };
      yield { line: { k: 'ok', t: 'merged · revert ready: git revert <sha>' }, st: { merge: 'done', ship: 'done' }, token: 'ship', done: true };
      return;
    }
    yield { line: { k: 'await', t: 'STATUS: OK review passed. AWAITING HUMAN: final_approval. Stop and report to the person (packet: pipeline/reports/review_packet.md).' }, st: { review: 'done', g2: 'await' }, token: 'g2' };
    const d = yield { gate: { id: 'g2', title: 'Gate 2 · ship the packet?', canApprove: true,
      body: [`${sc.reqs.length}/${sc.reqs.length} requirements pass, run by the script.`, 'Reviewer: VERDICT pass, 0 blockers.', 'Snyk: 0 blocking findings.'] } };
    if (d === 'reject') {
      yield { line: { k: 'human', t: AP + 'reject final_approval --note "log every lockout to the audit table"' } };
      yield { line: { k: 'ok', t: 'STATUS: OK final_approval rejected, earlier stage reopened' }, st: { g2: 'idle', review: 'idle', build: 'idle' } };
      yield { line: { k: 'note', t: '# your note goes to the implementer as pipeline/reports/human_feedback.md' } };
      continue;
    }
    yield { line: { k: 'human', t: AP + 'approve final_approval --note "packet read"' } };
    yield { line: { k: 'ok', t: 'STATUS: OK final_approval approved after 1.4 minutes' }, st: { g2: 'done', ship: 'done' }, token: 'ship', done: true };
    return;
  }
  yield { line: { k: 'esc', t: 'STATUS: ESCALATED implement hit the attempt limit (3). Stop and tell the person.' }, done: true };
}

/* ---------- the real recorded run, for Replay ---------- */
export const REPLAY: { cap?: [string, string]; k?: LineKind; t?: string; st?: Partial<Record<StationId, SState>> }[] = [
  { cap: ['critic', 'An agent attacks the spec before anyone writes code'] },
  { k: 'cmd', t: 'claude -p "/pipeline"' },
  { k: 'cmd', t: P + 'start critic', st: { critic: 'running' } },
  { k: 'ok', t: "STATUS: OK started critic attempt 1. Launch subagent 'requirements-critic' with the slice requirements REQ-001,REQ-002,REQ-003, spec specs/SPEC.md, report pipeline/reports/critic.md." },
  { k: 'agent', t: '● requirements-critic  reviewing the spec in a fresh context…' },
  { k: 'cmd', t: P + 'finish critic', st: { critic: 'done', g1: 'await' } },
  { k: 'await', t: 'STATUS: OK critic done, HIGH_FINDINGS=2. AWAITING HUMAN: spec_approval. Stop and report to the person (report: pipeline/reports/critic.md).' },
  { k: 'note', t: '# critic.md  [HIGH] order of whitespace replacement and character removal is undefined' },
  { k: 'note', t: '#            [HIGH] "whitespace" is undefined' },
  { cap: ['gate 1', 'Only you open the gate. The spec goes back for a fix'] },
  { k: 'human', t: AP + 'reject spec_approval --note "Demo operator: spec revised to fix the two HIGH findings (processing order, whitespace definition). Re-run the critic."', st: { critic: 'idle', g1: 'idle' } },
  { k: 'ok', t: 'STATUS: OK spec_approval rejected, earlier stage reopened' },
  { k: 'cmd', t: P + 'start critic', st: { critic: 'running' } },
  { k: 'ok', t: "STATUS: OK started critic attempt 2. Launch subagent 'requirements-critic' with the slice requirements REQ-001,REQ-002,REQ-003,REQ-004,REQ-005, spec specs/SPEC.md, report pipeline/reports/critic.md." },
  { k: 'agent', t: '● requirements-critic  tracing every example through the stated order…' },
  { k: 'cmd', t: P + 'finish critic', st: { critic: 'done', g1: 'await' } },
  { k: 'await', t: 'STATUS: OK critic done, HIGH_FINDINGS=0. AWAITING HUMAN: spec_approval. Stop and report to the person (report: pipeline/reports/critic.md).' },
  { k: 'human', t: AP + 'approve spec_approval --note "Demo operator: critic reports 0 HIGH; MED items accepted for a demo slice."', st: { g1: 'done' } },
  { k: 'ok', t: 'STATUS: OK spec_approval approved after 1.0 minutes' },
  { cap: ['tests', 'Tests written from the spec alone, then locked by hash'] },
  { k: 'cmd', t: P + 'start tests', st: { tests: 'running' } },
  { k: 'agent', t: '● test-author  writing tests from the spec only (src/ is unreadable)…' },
  { k: 'cmd', t: P + 'finish tests', st: { tests: 'done' } },
  { k: 'ok', t: 'STATUS: OK tests done and locked (3 files). New requirements fail as required, baseline requirements pass. Next: start implement' },
  { cap: ['implement', 'The script, not the agent, runs the suite'] },
  { k: 'cmd', t: P + 'start implement', st: { build: 'running' } },
  { k: 'agent', t: '● implementer  writing src/slugkit/__init__.py, the only path it may touch…' },
  { k: 'cmd', t: P + 'finish implement', st: { build: 'done' } },
  { k: 'ok', t: 'STATUS: OK implement verified by script: all slice tests pass, no unexpected failures in the suite. Next: start review' },
  { cap: ['review', 'A reviewer that skips its report gets sent back'] },
  { k: 'cmd', t: P + 'start review', st: { review: 'running' } },
  { k: 'agent', t: '● reviewer  reading the diff with fresh context…' },
  { k: 'cmd', t: P + 'finish review', st: { review: 'fail' } },
  { k: 'fail', t: 'STATUS: FAILED review (attempts left 2). Issues:\n  - missing report pipeline/reports/review.md' },
  { k: 'cmd', t: P + 'start review', st: { review: 'running' } },
  { k: 'agent', t: '● reviewer  attempt 2, writing pipeline/reports/review.md…' },
  { k: 'cmd', t: P + 'finish review', st: { review: 'done', g2: 'await' } },
  { k: 'await', t: 'STATUS: OK review passed. AWAITING HUMAN: final_approval. Stop and report to the person (packet: pipeline/reports/review_packet.md).' },
  { cap: ['gate 2', 'You read the packet and ship it'] },
  { k: 'human', t: AP + 'approve final_approval --note "Demo operator: packet read, 5/5 requirements pass, reviewer pass with nits."', st: { g2: 'done', ship: 'done' } },
  { k: 'ok', t: 'STATUS: OK final_approval approved after 0.4 minutes' },
  { k: 'sys', t: '▸ 5 requirements · 17 tests passing · 0 blockers · about $0.70 of agent time' }
];
