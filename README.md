<p align="center">
  <img alt="Shiftline, the agentic software factory. Lit where it matters, dark where it's safe. Scripts decide pass and fail. You open the gates." src="docs/assets/banner.png" width="100%">
</p>

<p align="center">
  <a href="https://shiftline-software-factory.vercel.app"><img alt="Open the live playground" src="https://img.shields.io/badge/%E2%96%B6%20live%20playground-open-22D3EE?style=for-the-badge&labelColor=07060D"></a>
</p>

<p align="center">
  <a href="https://github.com/markusweldon/shiftline-software-factory/actions/workflows/selftest.yml"><img alt="Self-test" src="https://github.com/markusweldon/shiftline-software-factory/actions/workflows/selftest.yml/badge.svg?branch=main"></a>
  <img alt="Python 3.10+" src="https://img.shields.io/badge/python-3.10%2B-8B5CF6?style=flat-square&labelColor=07060D">
  <img alt="Standard library only" src="https://img.shields.io/badge/deps-stdlib%20only-8B5CF6?style=flat-square&labelColor=07060D">
  <img alt="Runs on Claude Code" src="https://img.shields.io/badge/runs%20on-Claude%20Code-F472B6?style=flat-square&labelColor=07060D">
  <img alt="Security gate: Snyk" src="https://img.shields.io/badge/security%20gate-Snyk-A3E635?style=flat-square&labelColor=07060D">
</p>

<p align="center">
  <a href="#the-factory-floor"><b>Factory floor</b></a> &nbsp;·&nbsp;
  <a href="#try-the-playground"><b>Playground</b></a> &nbsp;·&nbsp;
  <a href="#see-it-run"><b>See it run</b></a> &nbsp;·&nbsp;
  <a href="#the-lit-lane"><b>Lit lane</b></a> &nbsp;·&nbsp;
  <a href="#quickstart"><b>Quickstart</b></a> &nbsp;·&nbsp;
  <a href="#existing-codebases"><b>Existing code</b></a> &nbsp;·&nbsp;
  <a href="#the-autonomy-dial"><b>Autonomy</b></a> &nbsp;·&nbsp;
  <a href="docs/REFERENCE.md"><b>Reference</b></a>
</p>

**Shiftline is an agentic software factory for Claude Code.** Specialist agents build software on a staged line and hand work to each other through files. Every station is checked by a script, never by the agent that did the work. Risky changes stay *lit*: a person approves the spec and the result. Safe, reversible changes will run *dark*, end to end, through the same checks.

> **Built so far:** the lit lane, the verification checks marked with a tick, and the Snyk scan gate. **Not built yet:** intake automation, the risk router, the dark lane and the dashed checks. The diagrams mark both.

## The factory floor

<p align="center">
  <img alt="The Shiftline factory floor. Intake feeds a risk router. Risky work takes the lit lane: spec, critic, a human gate, tests, build, review and a second human gate. Safe work takes the planned dark lane, which auto-merges. Both lanes pass one verification spine: scope diff, test lock, red check, suite run, Snyk scan and report parse are live; hidden tests, mutation testing and CI re-verify are planned. Then ship, and production signals return to intake." src="docs/assets/factory.png" width="100%">
</p>

Most agentic factories differ in one thing: who checks the work. In Shiftline, three things never change from lane to lane:

- **Agents don't grade themselves.** A script checks each stage before the next may start. An agent saying "done" never counts.
- **Tests come first, then lock.** Tests are written from the spec alone, must fail before any code exists, then are locked by hash.
- **Risk decides how much you're involved.** Auth, payments, data and public APIs go through the lit lane and its two human gates. Low-risk work will skip the gates, never the checks.

## Try the playground

**[Open the live playground →](https://shiftline-software-factory.vercel.app)**

[`web/`](web/) is the **Shiftline Playground**, an interactive simulator of the factory that runs in your browser. Route a change by risk, run it down the lit or dark lane, open the gates yourself, and inject faults to see which guard catches each one. It also replays the real recorded run and generates `config.json` and `roles.json` for your project.

```bash
cd web && npm install && npm run dev
```

It is a static Vite + React site, so it deploys on Vercel with the root directory set to `web`.

## See it run

<p align="center">
  <img alt="A real run of the lit lane, sped up. The critic finds 2 HIGH findings, the person rejects gate 1 and revises the spec, the critic passes, tests are locked, the script verifies the implementer, a reviewer that skipped its report is retried, and the person approves gate 2." src="docs/assets/demo.gif" width="100%">
</p>

A real run on a small `slugkit` library, recorded with Claude Code 2.1.337 and sped up. Every `STATUS:` line is the script's own output. Nothing was staged:

| Station | What happened |
|---|---|
| **Critic** | Found 2 HIGH findings in the first spec: processing order and "whitespace" were undefined. |
| **Gate 1** | The person fixed the spec and rejected the gate. The critic re-ran and found nothing. Approved. |
| **Tests** | 17 tests from the spec alone. A hook blocked the test author from searching the whole project. |
| **Build** | The script ran the suite itself: all 5 requirements pass. |
| **Review** | The first reviewer forgot its report, so the script failed the stage and re-ran it. Then `VERDICT: pass`. |
| **Gate 2** | The person read the packet and approved. About $0.70 of agent time. |

## The lit lane

<p align="center">
  <img alt="The lit lane station by station: you and Claude write the spec, optional impact and architect stations, a critic, gate 1, a test author, an implementer, a reviewer and gate 2. Under each station, the check the script runs before the next station may start." src="docs/assets/line.png" width="100%">
</p>

Six agent roles, two of them optional. Each runs in a fresh context, writes only to its own paths, and hands off through files. Three guards keep every agent in its lane:

<p align="center">
  <img alt="Three guards along one slice: hooks check every tool call, scripts check every stage, and you open two gates." src="docs/assets/layers.png" width="100%">
</p>

- **Hooks** block writes outside a role's paths, block the test author from reading source, and block agents launched out of order.
- **Scripts** diff every changed file against the role's paths and hash-lock tests. They run the red check, the suite and the security scan, and parse each report.
- **You** run `approve.sh`, the only way through a gate. Agents are told never to run it, and permission rules make Claude Code ask you or refuse.

The full role table and enforcement details are in the [reference](docs/REFERENCE.md#structure).

## Quickstart

1. Copy this folder into your project. In `pipeline/config.json`, set `test_command` for your stack. In `pipeline/roles.json`, set the paths each role may write for your layout.
2. In Claude Code, run `/interview <your rough idea>`. It asks one question at a time, then writes the spec and a slice file.
3. Run `/pipeline`. It runs the stages and stops at each gate.
4. At a gate, read the file it names, then open the gate yourself:

```bash
./pipeline/scripts/approve.sh approve spec_approval --note "why"
```

After any change, check the setup with `python3 pipeline/selftest/run.py`, which runs 161 checks. CI runs it on every push.

## Existing codebases

<p align="center">
  <img alt="Existing code: /baseline reads the code and lists what it does; you classify each behavior as intended, accidental or unknown. Only intended behavior becomes a locked characterization test." src="docs/assets/baseline.png" width="100%">
</p>

```bash
python3 install.py /path/to/your/project --dry-run
```

The installer never overwrites a file. It merges `.claude/settings.json` and appends its rules to `CLAUDE.md`. Then `/baseline <area>` turns what the code does today into tests, but only for behavior you mark as intended, so a bug never becomes a requirement. See [Existing projects](docs/REFERENCE.md#existing-projects).

### Security scan gate

Set `"scan_stage": true` in `pipeline/config.json`. After the tests pass, the script runs **Snyk Code** on every file the slice changed. If a dependency manifest changed, it also runs **Snyk Open Source**. A finding rated `high` or above sends the work back to the implementer, like a failing test. If the scanner can't run, the slice stops and waits for you. A scan that didn't run never counts as a pass.

```bash
npm install -g snyk && snyk auth
```

Any scanner that writes SARIF can be added the same way. Details are in [Security scan stage](docs/REFERENCE.md#security-scan-stage).

## The autonomy dial

<p align="center">
  <img alt="Autonomy levels 0 to 5, from spicy autocomplete to dark factory. The live lit lane covers levels 3 and 4. The planned dark lane reaches level 5, for low-risk work only." src="docs/assets/ladder.png" width="100%">
</p>

On Dan Shapiro's autonomy levels, a factory isn't one level. Each lane gets its own. The lit lane sits at levels 3 and 4: you own the spec and the final packet. The dark lane will run at level 5, but only for low-risk, reversible work, and only because the verification spine is strong enough to stand in for a reviewer.

**Next up:**

1. **Harden the lit lane.** Detect any edit to pipeline state, require every locked test to report a result, and tie approvals to a person's identity.
2. **Make it a team tool.** Run approvals as PR reviews, have CI re-run the checks, keep hidden scenario tests outside the repo, and add a mutation score.
3. **Open the dark lane.** Take intake from issues and Snyk findings, add a risk router with an audit trail, and auto-merge only when the spine passes.

## Know the limits

Hooks and permission rules slow an agent down, but they are not a security boundary. An agent with Bash can still reach files through the shell, and the gate checks an environment variable, not who you are. The spec is the weak point: a wrong spec gets built faithfully. Every limit, with mitigations, is in the [reference](docs/REFERENCE.md#limits-you-should-know-about).

<p align="center"><sub>Diagrams, banner and demo regenerate from <code>docs/site/</code>.</sub></p>
