<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
    <img alt="Software Factory: specialist agents on a staged line. Scripts decide pass and fail. You open the gates." src="docs/assets/banner-light.png" width="100%">
  </picture>
</p>

<p align="center">
  <img alt="Python 3.9+" src="https://img.shields.io/badge/python-3.9%2B-2b3a4a?style=flat-square">
  <img alt="Standard library only" src="https://img.shields.io/badge/deps-stdlib%20only-2b3a4a?style=flat-square">
  <img alt="Claude Code" src="https://img.shields.io/badge/runs%20on-Claude%20Code-ff4f1f?style=flat-square">
  <img alt="Self-test: 149 checks" src="https://img.shields.io/badge/self--test-149%20checks-ffc21a?style=flat-square&labelColor=15171a">
  <img alt="Human gates: 2" src="https://img.shields.io/badge/human%20gates-2-ff4f1f?style=flat-square&labelColor=15171a">
</p>

# Staged agent pipeline: reference setup

A starting point for building software with specialist agents that hand work to each other through files, with scripts deciding pass and fail and the person approving at two gates. It works on a new project and, with the additions described under "Existing projects", on one that already has code.

## See it run

<p align="center">
  <img alt="A real /pipeline run, sped up: the critic finds 2 HIGH findings, the person revises the spec and rejects gate 1, the critic passes, tests are locked, the implementer is verified by script, a reviewer that forgot its report is retried, and the person approves gate 2." src="docs/assets/demo.gif" width="100%">
</p>

A real run on a tiny `slugkit` library (5 requirements), recorded in a sandbox with Claude Code 2.1.337 and sped up. Every `STATUS:` line is the script's own output. What happened, unscripted:

| Stage | What the line did |
|---|---|
| Critic | Found **2 HIGH findings** in the first spec: processing order and "whitespace" were undefined. |
| Gate 1 | The person revised the spec, rejected the gate, and the critic re-ran: **0 HIGH**. Approved. |
| Tests | 17 tests from the spec alone. `read_guard` **blocked** the test author from searching the project root. Red check passed, tests locked. |
| Implement | The script ran the suite itself: all slice tests pass. |
| Review | The first reviewer **forgot to write its report**; the script failed the stage and re-ran it. Second pass: `VERDICT: pass`, `BLOCKERS: 0`. |
| Gate 2 | The person read the packet and approved. Total agent cost about $0.70. |

## Flow

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/line-dark.png">
    <img alt="The line: you and Claude write the spec, optional impact and architect stations, a critic, gate 1, a test author, an implementer, a reviewer, gate 2. Below each station, the check pipeline.py runs before the next may start." src="docs/assets/line-light.png" width="100%">
  </picture>
</p>

```
/baseline <area>  (existing code only, main session)  -> baseline requirements, docs/interfaces.md
/interview <idea> (main session, with you)            -> specs/SPEC.md + specs/slices/<name>.json + pipeline init
/pipeline         (orchestrator)
  impact-analyst (optional, read-only)                -> pipeline/reports/impact.md
  architect (optional, design docs only)              -> docs/architecture.md, docs/adr/*, pipeline/reports/architect.md
  requirements-critic (fresh context)                 -> pipeline/reports/critic.md
  GATE 1: you approve spec, change surface and design -> approve.sh approve spec_approval
  test-author (tests only, cannot read source)        -> tests locked by hash, red check by script
  implementer (source only, declared paths)           -> the script runs the suite and decides
  reviewer (fresh context)                            -> verdict parsed by script
  GATE 2: you review the packet                       -> approve.sh approve final_approval
```

Only two things reach you in a normal run: the spec gate and the final gate. Escalations also stop the run: scope violation, test tampering, attempt limit.

## Structure

Dashed stations run only when switched on in `pipeline/config.json`; with both off, the main session feeds the critic directly. The `/pipeline` orchestrator starts each stage, launches the subagent, and relays the script's status. It never judges quality. After every stage the script compares the files that changed against the role's allowed paths and stops the run on any difference.

| Role | Writes only | Reads | Script check after the stage |
|---|---|---|---|
| Main session | `specs/**`, `docs/**`, `*.md` | everything | `init`: spec parses, slice valid, existing tests locked |
| impact-analyst (optional) | `pipeline/reports/impact.md` | codebase, spec | expected `TOUCH` paths vs allowed paths; warns at gate 1 |
| architect (optional) | `docs/architecture.md`, `docs/adr/**`, `pipeline/reports/architect.md` | codebase, spec, impact report | ADR sections present, every requirement allocated; open questions block approval |
| requirements-critic | `pipeline/reports/critic.md` | spec, slice file, design docs | `HIGH_FINDINGS` parsed; spec and design hashed for gate 1 |
| test-author | `tests/**`, `pipeline/reports/tests.md` | spec, tests, `docs/`; not source | red check (new fail, baseline pass); a changed locked test escalates |
| implementer | `src/**`, build files, the slice's `allowed_paths`, `pipeline/reports/implement.md` | everything | script runs the suite; failures retry up to the attempt limit, then stop |
| reviewer | `pipeline/reports/review.md` | everything, plus `git diff` | `VERDICT` and `BLOCKERS` parsed; blockers send work back to the implementer |

Three layers keep the roles apart:

1. **Hooks, before each tool call.** They block writes outside the calling role's paths, reads of source by the test author, and subagent launches out of order. A subagent with Bash can still reach files through the shell, which is why the next layer exists.
2. **Scripts, after each stage.** `pipeline.py` runs the scope check, the test lock, the red check and the suite, and parses the reports. No agent grades its own work.
3. **You, at two gates.** `approve.sh` is the only way through either gate. The agents are told never to run it, and permission rules ask or deny.

<details>
<summary>Mermaid version of this diagram (editable)</summary>

```mermaid
flowchart TD
  M["<b>Main session</b> (you + Claude)<br/>/baseline, /interview"]
  I["<b>impact-analyst</b><br/>optional, read-only"]
  A["<b>architect</b><br/>optional, design docs only"]
  C["<b>requirements-critic</b><br/>fresh context"]
  G1{{"<b>GATE 1</b> you approve<br/>spec, slice, design"}}
  T["<b>test-author</b><br/>cannot read source"]
  Im["<b>implementer</b><br/>only role that writes source"]
  R["<b>reviewer</b><br/>fresh context"]
  G2{{"<b>GATE 2</b> you approve<br/>review packet"}}
  M --> I --> A --> C --> G1 --> T --> Im --> R --> G2
  R -- "blockers" --> Im
  G1 -. "reject" .-> C
  G2 -. "reject, with your note" .-> Im
  classDef opt stroke-dasharray: 5 4
  classDef gate fill:#FF4F1F,stroke:#FF4F1F,color:#ffffff
  classDef agent fill:#2B3A4A,stroke:#506276,color:#ffffff
  class I,A opt
  class C,T,Im,R agent
  class G1,G2 gate
```

</details>

## Where this sits, and where it could go

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/ladder-dark.png">
    <img alt="Autonomy levels 0 to 5, from spicy autocomplete to dark factory. This scaffold covers levels 3 and 4: you approve the spec and the packet." src="docs/assets/ladder-light.png" width="100%">
  </picture>
</p>

On Dan Shapiro's autonomy ladder (Jan 2026) this is a deliberately **lit** factory: you own the spec and the final packet, agents do everything between. A proposed direction is to keep this line as the high-risk lane and add a router, a dark lane for low-risk work, and one shared verification spine:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/target-dark.png">
    <img alt="Proposed target: intake feeds a risk router; risky work takes the lit lane with two human gates, safe work takes a dark lane with auto-merge; both pass a verification spine of locked tests, hidden scenarios, a Snyk scan, mutation score and CI before shipping; production signals return to intake." src="docs/assets/target-light.png" width="100%">
  </picture>
</p>

> [!NOTE]
> The target diagram is a proposal, not something this repository does yet. The router, dark lane, hidden scenarios, Snyk scan stage and mutation score are not implemented.

## Layout

| Path | Purpose |
|---|---|
| `.claude/settings.json` | hooks, ask and deny rules for the approval script, env |
| `.claude/agents/*.md` | six subagent roles (two optional) with explicit tool lists |
| `.claude/skills/baseline`, `interview`, `pipeline` | reverse-engineering, requirements interview, orchestration |
| `.claude/hooks/role_guard.py` | blocks writes outside the calling role's paths, protects pipeline files, locks the approved spec and locked tests |
| `.claude/hooks/read_guard.py` | keeps the test author away from implementation code |
| `.claude/hooks/gate_guard.py` | allows a subagent launch only while its stage is running |
| `pipeline/config.json`, `roles.json` | test command, attempt limit, switches, per-role write globs |
| `pipeline/scripts/pipeline.py` | state machine: init, baseline, start, finish, approve, reject, reset, accept-baseline |
| `pipeline/scripts/approve.sh` | human gate wrapper |
| `pipeline/state.json`, `decisions.log`, `known_failures.json` | machine state, your decisions with minutes spent, accepted pre-existing failures |
| `pipeline/reports/` | one report per stage, plus `review_packet.md` |
| `pipeline/selftest/run.py` | 148 checks against simulated slices, hooks, git mode and the installer |
| `specs/` | `SPEC.md`, `slices/<name>.json`, `spec-template.md` |
| `docs/` | `architecture-template.md`; your `architecture.md`, `adr/`, and `interfaces.md` live here |
| `install.py` | adds the pipeline to an existing project without overwriting it |
| `docs/assets/` | README banner, diagrams (light and dark) and the demo GIF |
| `docs/site/` | source of the diagrams (`diagrams.js`), the explainer page, and the scripts that render the PNGs (`assets.html`, `shoot.js`) and the GIF (`term.html`, `render.js`) with Playwright and ffmpeg |

## Use on a new project

1. Copy this folder into your project. Edit `pipeline/config.json` `test_command` for your stack, and `roles.json` write globs for your layout.
2. In Claude Code: `/interview <your rough idea>`. It asks one question at a time and writes the spec, a slice file, and initialises the slice.
3. `/pipeline`. It runs stages and stops at each gate.
4. At a gate, read the named file, then run the command yourself in the session with a leading `!`, or in a terminal:
   `./pipeline/scripts/approve.sh approve spec_approval --note "why"`
   `./pipeline/scripts/approve.sh reject final_approval --note "what is wrong"` (the note is handed to the implementer)
5. Commit locked tests before implementation, so the final `git diff` shows source only.
6. Next slice: `/interview` again (add requirements, never renumber), then init. Existing tests stay locked and must keep passing.

Check the setup after any change: `python3 pipeline/selftest/run.py`.

## Existing projects

### Install

```
python3 install.py /path/to/your/project --dry-run
python3 install.py /path/to/your/project
```

It copies agents, skills, hooks and pipeline files, leaves anything that already exists alone (and tells you), merges `.claude/settings.json` (your env, permissions and hooks are kept; a `.bak` is written), appends the rules to `CLAUDE.md` between markers, extends `.gitignore`, and puts this README at `pipeline/README.md`. It is safe to run twice.

Then, by hand:

1. `pipeline/config.json`: set `test_command`, `tests_dir`, `src_dir`. Set `require_baseline` to `true`. The command must write JUnit XML to `{junit}`. Most runners can (pytest `--junitxml`, jest-junit, Maven and Gradle by default).
2. `pipeline/roles.json`: change the write globs to your layout. Monorepos and non-`src/` layouts need this. Per-slice extras go in the slice file instead.
3. `python3 pipeline/selftest/run.py` to confirm the scaffold works in your Python.
4. Commit everything so the slice diff starts clean.

### What changes for existing code

| Concern | How it is handled |
|---|---|
| Behavior that exists today | `/baseline <area>`: the person classifies each observed behavior as intended, accidental, or unknown. Intended ones become `[test, baseline]` requirements whose tests must PASS against current code. Accidental ones go under "Known quirks" and are not requirements. |
| Red check | New requirements must fail before implementation. Baseline requirements must pass. A new requirement whose test already passes is rejected as vacuous. |
| Existing tests | Locked by hash at the first `init`. A changed, deleted or added test file escalates. |
| Pre-existing failures | `pipeline.py baseline` runs the suite. The person reviews the failures and runs `approve.sh accept-baseline`, which writes `pipeline/known_failures.json`. Only those failures are ignored. Any other failing test blocks verification. |
| Intentional behavior changes | The slice file's `supersedes` names the withdrawn requirement ids and `amend_tests` names the existing test files the test author may edit. You approve both at gate 1. Tests outside the list stay locked. |
| Change surface | The slice file's `allowed_paths` adds narrow globs to the implementer's defaults. You approve the list at gate 1. A write outside it is blocked by the hook and, if done through the shell, escalated after the fact by the diff check. |
| Reading the code | The test author cannot read implementation paths (`test_author_read_deny`). It reads the spec, existing tests, and `docs/interfaces.md` (or type stubs, per `test_author_read_allow`). The baseline and interview skills produce the interface file. |
| Large repos, build output | File snapshots use `git ls-files`, so `.gitignore` applies. `init --branch` creates `slice/<name>`. The packet shows `git diff --stat` against the base commit. |
| Blast radius | Optional `impact_stage: true` adds a read-only impact analysis before the critic. The script compares the files it expects to change with the slice's allowed paths and warns at the gate. The reviewer also checks callers, diff discipline, and amended tests. |
| Bytecode caches | The test runner clears `__pycache__` under the source and test dirs and disables bytecode writing, because a same-size edit in the same second can otherwise hide a change. |

### Suggested first week

1. Install, configure, selftest, commit.
2. `/baseline` on one small area. Accept the baseline. Run `/pipeline` on the baseline slice, which writes and locks characterization tests. Review those tests yourself: they are the safety net for every later change.
3. A small real change through `/interview` then `/pipeline`, ideally one or two requirements.
4. Look at `pipeline/decisions.log` (minutes per gate) and the review packet. Decide whether to enable the impact stage.

## Optional stages

Both are off by default. Turn one on in `pipeline/config.json`, then run `init` again so the stage list is rebuilt.

| Switch | Role | Writes | Use when |
|---|---|---|---|
| `impact_stage` | `impact-analyst` | `pipeline/reports/impact.md` | Changing existing code whose callers and tests you do not know well |
| `architect_stage` | `architect` | `docs/architecture.md`, `docs/adr/*`, `pipeline/reports/architect.md` | A slice adds a component, moves a module boundary, changes a data model or public interface, or needs a technology choice |

Skip the architect stage for slices that follow existing structure. Run it once at project start and again when a slice crosses boundaries.

How the architect stage works:

- It runs before the critic. It allocates every slice requirement to a component, writes or updates `docs/architecture.md` (must have Components and Constraints headings), and records each questionable decision as an ADR with Status, Context, Decision, Alternatives and Consequences. The script rejects the stage if an ADR lacks a section, if architecture.md is missing, or if a slice requirement is not allocated in the report.
- Decisions that belong to you (product behavior, cost, risk, vendor) are listed as open questions with options and a recommendation. The report ends with `OPEN_QUESTIONS: n`. Approval is refused while n is above zero, unless you pass `--accept-findings`, which the decision log records. Answer by editing the docs through the main session, then re-run the architect and critic.
- The critic checks the design against the requirements. The design documents are hashed with the spec and slice file, so editing them after the critic reviewed them blocks approval, and they are write-locked once approved. Approving gate 1 therefore also accepts the ADRs, and the decision log lists them.
- The implementer must follow the design and file a dispute instead of deviating. The reviewer checks conformance and structural drift against the diff, and the packet has an Architecture section.
- The architect never writes code. It has no path to `src/` or `tests/`, and a write there escalates.

Limits specific to this stage: the script can check that design documents exist and have the right shape, not that the design is good. The critic and you are the checks, and a reviewer can only see drift that touches a boundary the documents state. A short, concrete Constraints section ("UI code never imports persistence") is what makes the review checkable.

## What the scripts enforce

- Spec lines parse (`REQ-nnn [method(, kind)] ... shall ...`), ids unique, kind valid.
- Slice file validity: ids exist, superseded ids are withdrawn, paths stay inside the project.
- Spec, slice file and design documents are hashed together. A change after the critic's review blocks approval, and all are write-locked while the slice is active.
- Per stage, the set of files changed (hash diff, git-aware) must sit inside the role's allowed paths. A violation escalates instead of retrying.
- Tests: every `[test]` requirement has a test with its id in the name; no test references an unknown id; stale references to withdrawn ids are flagged outside amend files; red and baseline checks as above.
- Tests are hash-locked. Implementation passes only when the script's own run passes every slice requirement's tests and no unexpected test fails.
- Final approval re-runs the suite and re-checks the lock.

## Limits you should know about

1. **Not a security boundary.** Hooks watch Edit, Write, NotebookEdit, Read, Grep, Glob and subagent launches. A subagent with Bash can still write or read files through the shell. The per-stage diff check catches writes after the fact and escalates, but it does not prevent them, and nothing catches shell reads of source by the test author. Remove Bash from a role's `tools` if you want a hard stop and can live without running commands there. Anthropic's permissions documentation says Bash rules are not a security boundary either.
2. **Gate separation is friction, not authentication.** The approve script checks an environment variable, and an `ask` rule plus deny rules sit in front of it. In auto-approve permission modes the `ask` rule may not prompt; verify in your version.
3. **Traceability by name token is shallow.** It shows a test names a requirement and passes. It does not show the test is a good test. The reviewer prompt asks for a wrong implementation that would still pass, and mutation testing (for example mutmut or Stryker) is the stronger check; it is not wired in.
4. **The spec is the weak point.** If the spec is wrong, the pipeline builds the wrong thing faithfully. The critic helps, and your gate is the real control.
5. **Baseline requirements are only as good as your classification.** Characterization tests pin current behavior. They detect change, not correctness. If you wave through accidental behavior as intended, the pipeline protects the bug. Sample some of the baseline tests by hand.
6. **The amend list is the weak spot for existing tests.** An amended test can be loosened. The packet lists amended tests first; read them against the superseded requirement.
7. **Pre-existing failures hide regressions of the same test.** A known-failing test that fails differently is still ignored. Keep the known-failure list short and fix those tests when you can.
8. **Inspection, analysis and demonstration requirements are not automated.** They appear as a checklist in the review packet for you.
9. **The interface file is trusted.** `docs/interfaces.md` lets the test author work without reading source. If it is wrong, tests will be wrong. The reviewer is the check.

## Unverified against your installed version

These came from documentation and could not be run here. Confirm each once:

- The hook input carries `agent_type` equal to the subagent name. Observed working in Claude Code 2.1.337: in the demo run, `read_guard.py` blocked the test author by role ("searching the project root is not allowed for the test author"). Re-check after a Claude Code upgrade. If not, subagent writes appear as `main` and are blocked with a message naming the detected role. Adjust the hooks to the field your version provides. For `read_guard.py` the failure is the opposite: the test author would be treated as `main` and not restricted, so test it once (have the test author try to read `src/`).
- The `Agent|Task` matcher and the `subagent_type` input field name for launching subagents.
- The `Read|Grep|Glob` matcher, and that Grep and Glob pass their directory in an input field named `path`.
- `onFailure: "block"` requires a recent Claude Code release (the docs cite v2.1.295 or later). Without it, a crashing hook may not block. The hooks already exit 2 on every internal error.
- `CLAUDE_CODE_FORK_SUBAGENT=0` so the orchestrator waits for subagents in interactive sessions.
- Whether project permission rules apply inside subagents the way they do in the main session.
- Python 3.9 or later is assumed for the scripts. Pytest is the default test runner; other runners need a `test_command` that writes JUnit XML and puts the requirement id in the test name or class.

## Team use (later)

Move `state.json`, `decisions.log` and `known_failures.json` out of local files into a shared system, give each approval an identity (a PR review or a signed commit instead of a shell script), run the pipeline per branch, and have CI re-run the verification and lock checks. The role and stage structure carries over unchanged.
