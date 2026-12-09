<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.png">
    <img alt="Software Factory: specialist agents on a staged line. Scripts decide pass and fail. You open the gates." src="docs/assets/banner-light.png" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://github.com/markusweldon/software-factory/actions/workflows/selftest.yml"><img alt="Self-test" src="https://github.com/markusweldon/software-factory/actions/workflows/selftest.yml/badge.svg?branch=main"></a>
  <img alt="Python 3.10+" src="https://img.shields.io/badge/python-3.10%2B-2b3a4a?style=flat-square">
  <img alt="Standard library only" src="https://img.shields.io/badge/deps-stdlib%20only-2b3a4a?style=flat-square">
  <img alt="Runs on Claude Code" src="https://img.shields.io/badge/runs%20on-Claude%20Code-ff4f1f?style=flat-square">
  <img alt="Security gate: Snyk" src="https://img.shields.io/badge/security%20gate-Snyk-ffc21a?style=flat-square&labelColor=15171a">
</p>

<p align="center">
  <a href="#see-it-run"><b>See it run</b></a> &nbsp;·&nbsp;
  <a href="#how-it-works"><b>How it works</b></a> &nbsp;·&nbsp;
  <a href="#quickstart"><b>Quickstart</b></a> &nbsp;·&nbsp;
  <a href="#existing-codebases"><b>Existing code</b></a> &nbsp;·&nbsp;
  <a href="#security-scan-gate"><b>Security gate</b></a> &nbsp;·&nbsp;
  <a href="#where-this-is-going"><b>Roadmap</b></a> &nbsp;·&nbsp;
  <a href="docs/REFERENCE.md"><b>Reference</b></a>
</p>

A reference setup for building software with specialist Claude Code agents that hand work to each other through files. **Scripts decide pass and fail. No agent grades its own work. You approve at two gates.** Works on a new project, and on one that already has code.

## See it run

<p align="center">
  <img alt="A real /pipeline run, sped up: the critic finds 2 HIGH findings, the person revises the spec and rejects gate 1, the critic passes, tests are locked, the implementer is verified by script, a reviewer that forgot its report is retried, and the person approves gate 2." src="docs/assets/demo.gif" width="100%">
</p>

A real run on a tiny `slugkit` library, recorded with Claude Code 2.1.337 and sped up. Every `STATUS:` line is the script's own output. Nothing in it was scripted:

| | What the line did |
|---|---|
| **Critic** | Found 2 HIGH findings in the first spec: processing order and "whitespace" were undefined. |
| **Gate 1** | The person fixed the spec and rejected the gate. The critic re-ran and found none. Approved. |
| **Tests** | 17 tests from the spec alone. The hook blocked the test author from searching the project root. |
| **Implement** | The script ran the suite itself: all 5 requirements pass. |
| **Review** | The first reviewer forgot to write its report, so the script re-ran it. Then `VERDICT: pass`. |
| **Gate 2** | The person read the packet and approved. About $0.70 of agent time. |

## How it works

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/line-dark.png">
    <img alt="The line: you and Claude write the spec, optional impact and architect stations, a critic, gate 1, a test author, an implementer, a reviewer, gate 2. Below each station, the check pipeline.py runs before the next may start." src="docs/assets/line-light.png" width="100%">
  </picture>
</p>

Six agent roles, two optional. Each runs in a fresh context, writes only its own paths, and hands off through files. After every stage `pipeline.py` checks the result before the next station may start. Three layers keep each agent in its lane:

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/layers-dark.png">
    <img alt="Three layers along one slice: hooks check every tool call, scripts check every stage, and you open two gates." src="docs/assets/layers-light.png" width="100%">
  </picture>
</p>

- **Hooks** block writes outside a role's paths, the test author's reads of source, and agent launches out of order.
- **Scripts** diff every changed file against the role's globs, hash-lock tests, run the red check, the suite and the security scan, and parse each report.
- **You** run `approve.sh`, the only way through a gate. Agents are told never to, and permission rules ask or deny.

The full role table and enforcement details are in the [reference](docs/REFERENCE.md#structure).

## Quickstart

1. Copy this folder into your project. Set `test_command` in `pipeline/config.json` for your stack and the write globs in `pipeline/roles.json` for your layout.
2. In Claude Code, run `/interview <your rough idea>`. It asks one question at a time, then writes the spec and a slice file.
3. Run `/pipeline`. It runs the stages and stops at each gate.
4. At a gate, read the named file, then open it yourself:

```bash
./pipeline/scripts/approve.sh approve spec_approval --note "why"
```

Check the setup after any change with `python3 pipeline/selftest/run.py` (161 checks). CI runs it on every push.

## Existing codebases

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/baseline-dark.png">
    <img alt="Brownfield adoption: /baseline reads existing code and lists its behaviors; you classify each as intended, accidental or unknown. Intended behaviors become locked characterization tests that every later slice must keep green." src="docs/assets/baseline-light.png" width="100%">
  </picture>
</p>

```bash
python3 install.py /path/to/your/project --dry-run
```

The installer never overwrites a file, merges `.claude/settings.json`, and appends its rules to `CLAUDE.md`. Then `/baseline <area>` turns what the code does today into tests, but only for the behavior you mark as intended, so bugs never become requirements. See [Existing projects](docs/REFERENCE.md#existing-projects).

## Security scan gate

Set `"scan_stage": true` and the script runs **Snyk Code** on every file the slice changed, and **Snyk Open Source** when a dependency manifest changed, right after the tests pass. A finding at `high` or above sends the work back to the implementer like a failing test. If the scanner can't run, the slice escalates to you. A scan that never ran is never treated as a pass.

```bash
npm install -g snyk && snyk auth
```

Any scanner that writes SARIF can be added the same way. Details are in [Security scan stage](docs/REFERENCE.md#security-scan-stage).

## Where this is going

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/ladder-dark.png">
    <img alt="Autonomy levels 0 to 5, from spicy autocomplete to dark factory. This scaffold covers levels 3 and 4." src="docs/assets/ladder-light.png" width="100%">
  </picture>
</p>

On Dan Shapiro's autonomy ladder this is a deliberately **lit** factory: you own the spec and the final packet. The proposed next step keeps this line as the high-risk lane, and adds a risk router and a dark lane for low-risk work. Both lanes would share one verification spine.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/target-dark.png">
    <img alt="Proposed target: intake feeds a risk router; risky work takes the lit lane with two human gates, safe work takes a dark lane with auto-merge; both pass a verification spine before shipping; production signals return to intake." src="docs/assets/target-light.png" width="100%">
  </picture>
</p>

> [!NOTE]
> The target is a proposal. The router, dark lane, hidden scenarios and mutation score are not built yet. The Snyk scan is.

## Know the limits

Hooks and permission rules are friction, not a security boundary: an agent with Bash can still reach files through the shell, and the gate is an environment variable, not an identity. The spec is the weak point: a wrong spec gets built faithfully. All the limits, with mitigations, are in the [reference](docs/REFERENCE.md#limits-you-should-know-about).

<p align="center"><sub>Built on <a href="https://github.com/DericAtSnyk/agentic-scaffold">DericAtSnyk/agentic-scaffold</a>. Diagrams and the demo regenerate from <code>docs/site/</code>.</sub></p>
