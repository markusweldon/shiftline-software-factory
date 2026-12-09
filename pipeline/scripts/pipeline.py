#!/usr/bin/env python3
"""Pipeline state machine. Scripts, not the LLM, decide pass/fail.

Agent commands:  init | status | start STAGE | finish STAGE | baseline
Human commands:  approve | reject | reset | accept-baseline  (run through approve.sh)

Every command prints a first line beginning 'STATUS:'. Exit codes:
0 ok, 1 refused or retryable failure, 3 escalated (stop and tell the human).
"""
import argparse
import os
import shutil
import subprocess
import sys

from common import *  # noqa: F401,F403

BASE_ORDER = ["critic", "spec_approval", "tests", "implement", "review", "final_approval"]
HUMAN = {"spec_approval", "final_approval"}
RERUNNABLE = {"impact", "architect", "critic"}  # may run again until the spec is approved
REPORT = {
    "impact": "pipeline/reports/impact.md",
    "architect": "pipeline/reports/architect.md",
    "critic": "pipeline/reports/critic.md",
    "tests": "pipeline/reports/tests.md",
    "implement": "pipeline/reports/implement.md",
    "review": "pipeline/reports/review.md",
}


def out(line, code=0):
    print(line)
    sys.exit(code)


def need():
    s = load_state()
    if not s:
        out("STATUS: REFUSED no pipeline state. Run: python3 pipeline/scripts/pipeline.py init --slice NAME", 1)
    return s


def order_for_cfg():
    return (["impact"] if cfg().get("impact_stage") else []) + (["architect"] if cfg().get("architect_stage") else []) + BASE_ORDER


def agent_for(stage):
    for name, spec in roles()["agents"].items():
        if spec.get("stage") == stage:
            return name
    out("STATUS: REFUSED no agent role maps to stage %s" % stage, 1)


def allowed_globs(s, stage):
    return effective_write(agent_for(stage), s)


def prereq_ok(s, stage):
    o = s["order"]
    i = o.index(stage)
    return i == 0 or s["stages"][o[i - 1]]["status"] in ("done", "approved")


def log(s, msg):
    s.setdefault("log", []).append("%s %s" % (stamp(), msg))


def decision(entry):
    entry["ts"] = stamp()
    with open(DECISIONS, "a") as f:
        f.write(json.dumps(entry, sort_keys=True) + "\n")


def spec_or_die():
    spec, errs = parse_spec()
    if errs:
        out("STATUS: REFUSED spec problems:\n  - " + "\n  - ".join(errs), 1)
    return spec


def slice_or_die(name, spec):
    meta, errs = load_slice(name, spec)
    if errs:
        out("STATUS: REFUSED slice file problems:\n  - " + "\n  - ".join(errs), 1)
    return meta


def test_sources():
    d = ROOT / cfg()["tests_dir"]
    return [p for p in d.rglob("*") if p.is_file() and "__pycache__" not in p.parts] if d.exists() else []


def tests_snapshot():
    return {p.relative_to(ROOT).as_posix(): sha(p) for p in test_sources()}


# ---------------------------------------------------------------- init
def cmd_init(a):
    spec = spec_or_die()
    if cfg().get("require_baseline") and not KNOWN_FAILURES.exists():
        out("STATUS: REFUSED require_baseline is on and no baseline is accepted. Run 'pipeline.py baseline', review it, then the person runs approve.sh accept-baseline.", 1)
    if cfg().get("scan_stage"):
        missing = scan_tools_missing()
        if missing:
            out("STATUS: REFUSED scan_stage is on but these scanners are not on PATH: %s. Install and authenticate them (for Snyk: npm i -g snyk, then snyk auth or SNYK_TOKEN), or set scan_stage to false." % ", ".join(missing), 1)
    meta = slice_or_die(a.slice, spec)
    if a.reqs:
        reqs = sorted(norm_id(x) for x in a.reqs.split(","))
    elif meta and meta["reqs"]:
        reqs = meta["reqs"]
    else:
        reqs = sorted(r for r, v in spec.items() if v["method"] != "withdrawn")
    bad = [r for r in reqs if r not in spec or spec[r]["method"] == "withdrawn"]
    if bad:
        out("STATUS: REFUSED unknown or withdrawn requirement ids: %s" % ", ".join(bad), 1)
    old = load_state()
    locked = {}
    if old:
        done = old["stages"]["final_approval"]["status"] == "approved"
        if not done and not a.force:
            out("STATUS: REFUSED previous slice '%s' is not finally approved (use --force to abandon it)" % old["slice"], 1)
        locked = old.get("locked_tests", {})
        arch = RUNS / ("archive-" + old["slice"])
        arch.mkdir(parents=True, exist_ok=True)
        save_json(arch / "state.json", old)
        for f in REPORTS.glob("*.md"):
            shutil.move(str(f), str(arch / f.name))
    if a.branch:
        if not (ROOT / ".git").exists():
            out("STATUS: REFUSED --branch needs a git repository", 1)
        r = subprocess.run(["git", "checkout", "-b", "slice/" + a.slice], cwd=ROOT, capture_output=True, text=True)
        if r.returncode != 0:
            out("STATUS: REFUSED could not create branch slice/%s: %s" % (a.slice, r.stderr.strip()), 1)
    # Existing tests are locked from the first init on. Files added since the last slice are locked too.
    for f, h in tests_snapshot().items():
        locked.setdefault(f, h)
    REPORTS.mkdir(parents=True, exist_ok=True)
    save_json(RUNS / "slice_base.json", snapshot())
    o = order_for_cfg()
    s = {
        "slice": a.slice,
        "reqs": reqs,
        "order": o,
        "created": now(),
        "base_commit": git_head(),
        "slice_meta": {k: meta[k] for k in ("allowed_paths", "amend_tests", "supersedes")} if meta else {},
        "stages": {k: {"status": "pending", "attempts": 0} for k in o},
        "locked_tests": locked,
        "log": [],
    }
    log(s, "init slice %s with %d requirements" % (a.slice, len(reqs)))
    save_state(s)
    dirty = ""
    if (ROOT / ".git").exists():
        r = subprocess.run(["git", "status", "--porcelain"], cwd=ROOT, capture_output=True, text=True)
        if r.stdout.strip():
            dirty = " WARNING: the working tree has uncommitted changes. Commit first so the final diff shows only this slice."
    out("STATUS: OK slice %s initialised with %s; %d existing test files locked. Next: start %s.%s"
        % (a.slice, ", ".join(reqs), len(locked), o[0], dirty))


# ---------------------------------------------------------------- status
def cmd_status(a):
    s = need()
    lines = ["STATUS: slice %s, requirements %s" % (s["slice"], ", ".join(s["reqs"]))]
    nxt = None
    for st in s["order"]:
        x = s["stages"][st]
        lines.append("  %-14s %-10s attempts=%d" % (st, x["status"], x.get("attempts", 0)))
        if nxt is None and x["status"] not in ("done", "approved"):
            nxt = st
    if nxt is None:
        lines.append("NEXT: slice complete. Start another with init, or stop.")
    elif nxt in HUMAN:
        lines.append("NEXT: AWAITING HUMAN at %s. Stop and report to the person." % nxt)
    elif s["stages"][nxt]["status"] == "escalated":
        lines.append("NEXT: ESCALATED at %s. Stop and report to the person." % nxt)
    else:
        lines.append("NEXT: %s %s (role %s)" % ("finish" if s["stages"][nxt]["status"] == "running" else "start", nxt, agent_for(nxt)))
    out("\n".join(lines))


# ---------------------------------------------------------------- start
def cmd_start(a):
    s = need()
    st = a.stage
    if st in HUMAN or st not in s["order"]:
        out("STATUS: REFUSED %s is not an agent stage in this pipeline" % st, 1)
    x = s["stages"][st]
    if x["status"] == "escalated":
        out("STATUS: ESCALATED %s is escalated. Stop and tell the person." % st, 3)
    if x["status"] == "running":
        out("STATUS: REFUSED %s is already running. Run finish, or ask the person to reset it." % st, 1)
    if not prereq_ok(s, st):
        out("STATUS: REFUSED prerequisite stage is not complete", 1)
    if st in RERUNNABLE and s["stages"]["spec_approval"]["status"] == "approved":
        out("STATUS: REFUSED spec is already approved", 1)
    if x["status"] in ("done", "approved") and st not in RERUNNABLE:
        out("STATUS: REFUSED %s is already %s" % (st, x["status"]), 1)
    if st not in RERUNNABLE and x.get("attempts", 0) >= cfg()["max_attempts"]:
        x["status"] = "escalated"
        log(s, "%s escalated: attempt limit" % st)
        save_state(s)
        out("STATUS: ESCALATED %s hit the attempt limit (%d). Stop and tell the person." % (st, cfg()["max_attempts"]), 3)
    spec = spec_or_die()
    if st in RERUNNABLE:  # slice file may have been edited while the spec was still open
        meta = slice_or_die(s["slice"], spec)
        if meta:
            if meta["reqs"]:
                s["reqs"] = meta["reqs"]
            s["slice_meta"] = {k: meta[k] for k in ("allowed_paths", "amend_tests", "supersedes")}
        s["spec_sha_critic"] = spec_hash(s["slice"])
    x["attempts"] = x.get("attempts", 0) + 1
    x["status"] = "running"
    x["started"] = now()
    save_json(RUNS / ("baseline_%s.json" % st), snapshot())
    log(s, "start %s attempt %d" % (st, x["attempts"]))
    save_state(s)
    extra = ""
    sm = s.get("slice_meta", {})
    if st == "implement":
        if (REPORTS / "review.md").exists():
            extra += " Also read pipeline/reports/review.md (reviewer findings from the last attempt)."
        if sm.get("allowed_paths"):
            extra += " Extra paths you may write for this slice: %s." % ", ".join(sm["allowed_paths"])
        if cfg().get("scan_stage"):
            extra += " After the tests pass the script runs a security scan; findings at or above %s in files you change send the work back to you." % cfg().get("scan_fail_on", "high")
    if st == "tests":
        if sm.get("amend_tests"):
            extra += " Existing locked tests you may amend: %s." % ", ".join(sm["amend_tests"])
        if sm.get("supersedes"):
            extra += " Superseded requirements: %s." % ", ".join(sm["supersedes"])
        base = [r for r in s["reqs"] if spec[r]["kind"] == "baseline"]
        if base:
            extra += " Baseline requirements (tests must PASS against current code): %s." % ", ".join(base)
    if st == "architect":
        extra += " Design docs live in docs/architecture.md and docs/adr/ (template: docs/architecture-template.md)."
    if st in ("critic", "implement", "review") and (ROOT / "docs/architecture.md").exists():
        extra += " Architecture: docs/architecture.md and the decision records in docs/adr/%s." % (
            {"critic": " (check consistency with the requirements)", "implement": " (follow them; dispute instead of deviating)",
             "review": " (check conformance)"}[st])
    if (REPORTS / "human_feedback.md").exists() and st in ("implement", "tests"):
        extra += " Also read pipeline/reports/human_feedback.md."
    out("STATUS: OK started %s attempt %d. Launch subagent '%s' with the slice requirements %s, spec %s, report %s.%s"
        % (st, x["attempts"], agent_for(st), ",".join(s["reqs"]), cfg()["spec_path"], REPORT[st], extra))


# ---------------------------------------------------------------- finish helpers
def scope_check(s, st):
    base = load_json(RUNS / ("baseline_%s.json" % st), {})
    added, modified, deleted = diff(base, snapshot())
    allowed = allowed_globs(s, st)
    bad = [f for f in added + modified + deleted if not matches(f, allowed)]
    return bad, (added, modified, deleted)


def escalate(s, st, msg):
    s["stages"][st]["status"] = "escalated"
    log(s, "%s escalated: %s" % (st, msg))
    save_state(s)
    out("STATUS: ESCALATED %s. %s Stop and tell the person." % (st, msg), 3)


def retry(s, st, issues):
    x = s["stages"][st]
    x["status"] = "pending"
    x["issues"] = issues
    log(s, "%s failed: %s" % (st, "; ".join(issues)[:300]))
    save_state(s)
    left = cfg()["max_attempts"] - x["attempts"]
    out("STATUS: FAILED %s (attempts left %d). Issues:\n  - %s" % (st, max(left, 0), "\n  - ".join(issues)), 1)


def report_text(st):
    p = ROOT / REPORT[st]
    return p.read_text() if p.exists() else None


# ---------------------------------------------------------------- finish
def cmd_finish(a):
    s = need()
    st = a.stage
    if st in HUMAN or st not in s["order"]:
        out("STATUS: REFUSED %s is not an agent stage in this pipeline" % st, 1)
    x = s["stages"][st]
    if x["status"] != "running":
        out("STATUS: REFUSED %s is not running (status %s)" % (st, x["status"]), 1)
    spec = spec_or_die()
    bad, _ = scope_check(s, st)
    if bad:
        escalate(s, st, "SCOPE VIOLATION: files changed outside the %s role's allowed paths: %s." % (agent_for(st), ", ".join(bad)))
    if st not in RERUNNABLE and spec_hash(s["slice"]) != s.get("spec_sha_approved"):
        escalate(s, st, "spec or slice file changed since approval.")
    if report_text(st) is None:
        retry(s, st, ["missing report %s" % REPORT[st]])
    x["finished"] = now()
    {"impact": f_impact, "architect": f_architect, "critic": f_critic, "tests": f_tests, "implement": f_implement, "review": f_review}[st](s, spec, x)


def f_impact(s, spec, x):
    touch = re.findall(r"^\s*[-*]?\s*TOUCH:\s*(\S+)", report_text("impact"), re.M)
    allowed = effective_write("implementer", s)
    outside = [t for t in touch if not matches(t, allowed)]
    x["status"] = "done"
    x["outside"] = outside
    log(s, "impact done, %d files named, %d outside allowed paths" % (len(touch), len(outside)))
    save_state(s)
    warn = ""
    if outside:
        warn = " WARNING: the analysis expects changes outside the implementer's allowed paths: %s. Add them to allowed_paths in the slice file or revisit the scope." % ", ".join(outside)
    out("STATUS: OK impact analysis done (%d files expected to change).%s Next: start critic" % (len(touch), warn))


def f_architect(s, spec, x):
    rep = report_text("architect")
    issues = []
    m = re.search(r"^OPEN_QUESTIONS:\s*(\d+)\s*$", rep, re.M)
    if not m:
        issues.append("report must contain a line 'OPEN_QUESTIONS: <n>'")
    arch = ROOT / "docs" / "architecture.md"
    if not arch.exists():
        issues.append("docs/architecture.md is missing")
    else:
        text = arch.read_text(errors="ignore")
        for h in ("Components", "Constraints"):
            if not re.search(r"^#+\s*.*%s" % h, text, re.M | re.I):
                issues.append("docs/architecture.md needs a '%s' heading" % h)
    base = load_json(RUNS / "slice_base.json", {})  # validate every ADR touched in this slice, across retries
    added, modified, _ = diff(base, snapshot())
    adrs = [f for f in added + modified if matches(f, ["docs/adr/**"])]
    for f in adrs:
        text = (ROOT / f).read_text(errors="ignore")
        miss = [h for h in ("Context", "Decision", "Alternatives", "Consequences") if not re.search(r"^#+\s*.*%s" % h, text, re.M | re.I)]
        if not re.search(r"^\W*status\b", text, re.M | re.I):
            miss.insert(0, "Status")
        if miss:
            issues.append("%s lacks: %s" % (f, ", ".join(miss)))
    mentioned = tokens_in(rep)
    unalloc = [r for r in s["reqs"] if r not in mentioned]
    if unalloc:
        issues.append("report does not allocate requirement(s) to components: %s" % ", ".join(unalloc))
    if issues:
        retry(s, "architect", issues)
    x["status"] = "done"
    x["open_questions"] = int(m.group(1))
    x["adrs"] = adrs
    log(s, "architect done, %d ADRs, %d open questions" % (len(adrs), x["open_questions"]))
    save_state(s)
    out("STATUS: OK architect done (%d decision records written or changed), OPEN_QUESTIONS=%d.%s Next: start critic"
        % (len(adrs), x["open_questions"], " The person must answer these before approval." if x["open_questions"] else ""))


def f_critic(s, spec, x):
    m = re.search(r"^HIGH_FINDINGS:\s*(\d+)\s*$", report_text("critic"), re.M)
    if not m:
        retry(s, "critic", ["report must contain a line 'HIGH_FINDINGS: <n>'"])
    high = int(m.group(1))
    x["status"] = "done"
    x["high"] = high
    s["stages"]["spec_approval"] = {"status": "awaiting", "attempts": 0, "since": now()}
    log(s, "critic done, %d high findings" % high)
    save_state(s)
    out("STATUS: OK critic done, HIGH_FINDINGS=%d. AWAITING HUMAN: spec_approval. Stop and report to the person (report: %s)." % (high, REPORT["critic"]))


def f_tests(s, spec, x):
    issues = []
    meta = s.get("slice_meta", {})
    amend = meta.get("amend_tests", [])
    cur = tests_snapshot()
    for f, h in s.get("locked_tests", {}).items():
        if cur.get(f) != h and not matches(f, amend):
            escalate(s, "tests", "TEST TAMPERING: locked test file changed or removed and not listed in amend_tests: %s." % f)
    toks, stale = set(), set()
    for p in test_sources():
        t = tokens_in(p.read_text(errors="ignore"))
        toks |= t
        if not matches(p.relative_to(ROOT).as_posix(), amend):
            stale |= {r for r in t if r in spec and spec[r]["method"] == "withdrawn"}
    need_test = [r for r in s["reqs"] if spec[r]["method"] == "test"]
    missing = [r for r in need_test if r not in toks]
    if missing:
        issues.append("no test references requirement(s): %s (put the id in the test name, e.g. test_req_001_...)" % ", ".join(missing))
    unknown = sorted(t for t in toks if t not in spec)
    if unknown:
        issues.append("tests reference ids that are not in the spec: %s" % ", ".join(unknown))
    if stale:
        issues.append("tests outside amend_tests still reference withdrawn requirements: %s (list the files in amend_tests or fix the slice)" % ", ".join(sorted(stale)))
    rc, cases, tail = run_tests("red")
    res = req_results(s["reqs"], spec, cases)
    new_reqs = [r for r in need_test if spec[r]["kind"] == "new"]
    base_reqs = [r for r in need_test if spec[r]["kind"] == "baseline"]
    if new_reqs and rc == 0:
        issues.append("red check failed: the whole suite passes although the slice has new requirements")
    vac = [r for r in new_reqs if res[r]["passed"] > 0]
    if vac:
        issues.append("red check failed: tests already pass for new requirement(s) %s (vacuous, or the behavior already exists: make it a baseline requirement)" % ", ".join(vac))
    for r in base_reqs:
        if res[r]["tests"] and res[r]["not_passing"]:
            issues.append("baseline %s: characterization test fails against the current code: %s. Either the test misdescribes the behavior or the code has a bug. Do not guess; report it." % (r, ", ".join(res[r]["not_passing"])))
    if issues:
        retry(s, "tests", issues)
    s["locked_tests"] = cur
    x["status"] = "done"
    log(s, "tests done, %d files locked" % len(cur))
    save_state(s)
    out("STATUS: OK tests done and locked (%d files). New requirements fail as required, baseline requirements pass. Next: start implement" % len(cur))


def f_implement(s, spec, x):
    cur = tests_snapshot()
    for f, h in s["locked_tests"].items():
        if cur.get(f) != h:
            escalate(s, "implement", "TEST TAMPERING: locked test file changed or removed: %s." % f)
    extra = sorted(set(cur) - set(s["locked_tests"]))
    if extra:
        escalate(s, "implement", "TEST TAMPERING: new files under the tests directory: %s." % ", ".join(extra))
    rc, cases, tail = run_tests("verify")
    res = req_results(s["reqs"], spec, cases)
    issues = []
    for r in s["reqs"]:
        if spec[r]["method"] != "test":
            continue
        v = res[r]
        if v["tests"] == 0:
            issues.append("%s has no test results" % r)
        elif v["not_passing"]:
            issues.append("%s: not passing: %s" % (r, ", ".join(v["not_passing"])))
    issues += suite_problems(rc, cases, tail)
    save_json(RUNS / "verify.json", {"exit": rc, "results": res, "at": now()})
    scanned = ""
    if not issues and cfg().get("scan_stage"):
        added, modified, _ = diff(load_json(RUNS / "slice_base.json", {}), snapshot())
        problems, errors, rep = run_scans(added + modified)
        if errors:
            escalate(s, "implement", "SCAN ERROR: the security scan could not run, so nothing was verified: %s." % "; ".join(errors)[:600])
        if problems:
            issues += ["security scan (fail_on %s, files changed in this slice): %s" % (rep["fail_on"], p_) for p_ in problems]
        ran = [t["name"] for t in rep["tools"] if t.get("status") == "ran"]
        scanned = " Security scan: %s." % ("no findings at or above %s in %s" % (rep["fail_on"], ", ".join(ran)) if ran else "every scanner skipped (see the packet)")
    if issues:
        if x["attempts"] >= cfg()["max_attempts"]:
            escalate(s, "implement", "attempt limit reached with failing tests: %s." % "; ".join(issues)[:400])
        retry(s, "implement", issues)
    x["status"] = "done"
    log(s, "implement verified")
    save_state(s)
    out("STATUS: OK implement verified by script: all slice tests pass, no unexpected failures in the suite.%s Next: start review" % scanned)


def f_review(s, spec, x):
    t = report_text("review")
    v = re.search(r"^VERDICT:\s*(pass|fail)\s*$", t, re.M | re.I)
    b = re.search(r"^BLOCKERS:\s*(\d+)\s*$", t, re.M)
    if not v or not b:
        retry(s, "review", ["report must contain 'VERDICT: pass|fail' and 'BLOCKERS: <n>' lines"])
    if v.group(1).lower() == "fail" or int(b.group(1)) > 0:
        s["stages"]["implement"]["status"] = "pending"
        s["stages"]["review"]["status"] = "pending"
        log(s, "review failed, sent back to implement")
        save_state(s)
        left = cfg()["max_attempts"] - s["stages"]["implement"]["attempts"]
        out("STATUS: FAILED review found blockers (%s). Sent back to implement (attempts left %d). Next: start implement" % (b.group(1), max(left, 0)), 1)
    x["status"] = "done"
    s["stages"]["final_approval"] = {"status": "awaiting", "attempts": 0, "since": now()}
    build_packet(s, spec)
    log(s, "review passed, packet built")
    save_state(s)
    out("STATUS: OK review passed. AWAITING HUMAN: final_approval. Stop and report to the person (packet: pipeline/reports/review_packet.md).")


def build_packet(s, spec):
    ver = load_json(RUNS / "verify.json", {})
    base = load_json(RUNS / "slice_base.json", {})
    added, modified, deleted = diff(base, snapshot())
    tdir = cfg()["tests_dir"].rstrip("/") + "/"
    amended = [f for f in modified + deleted if f.startswith(tdir)]
    sm = s.get("slice_meta", {})
    L = ["# Review packet: slice %s" % s["slice"], "", "Built %s. Verdicts below come from scripts, not from an agent." % stamp(), "",
         "## Requirements", "", "| ID | Method | Kind | Tests | Passing | Statement |", "|---|---|---|---|---|---|"]
    manual = []
    for r in s["reqs"]:
        v = ver.get("results", {}).get(r, {})
        L.append("| %s | %s | %s | %s | %s | %s |" % (r, spec[r]["method"], spec[r]["kind"], v.get("tests", "-"), v.get("passed", "-"), spec[r]["text"]))
        if spec[r]["method"] in ("inspection", "analysis", "demonstration"):
            manual.append(r)
    L += ["", "## Needs your own verification (no automated test)", ""]
    L += ["- [ ] %s (%s): %s" % (r, spec[r]["method"], spec[r]["text"]) for r in manual] or ["- none"]
    L += ["", "## Existing tests", "",
          "Locked test files: %d. Known pre-existing failures accepted: %d." % (len(s["locked_tests"]), len(known_failures())),
          "Existing tests amended or removed in this slice (declared in amend_tests, review these first): " + (", ".join(amended) or "none"),
          "Requirements superseded by this slice: " + (", ".join(sm.get("supersedes", [])) or "none")]
    arch_changed = [f for f in added + modified + deleted if matches(f, cfg().get("architecture_paths", []))]
    if "architect" in s["stages"] or arch_changed:
        L += ["", "## Architecture", "",
              "Design documents changed in this slice: " + (", ".join(arch_changed) or "none"),
              "Open design questions accepted at the spec gate: %d" % s["stages"].get("architect", {}).get("open_questions", 0)]
    if cfg().get("scan_stage"):
        scan = load_json(RUNS / "scan.json", {})
        L += ["", "## Security scan", "", "Run by the script after the suite passed. Blocks at severity %s or above." % scan.get("fail_on", cfg().get("scan_fail_on", "high")), ""]
        for t in scan.get("tools", []):
            if t.get("status") == "ran":
                L.append("- %s: %d finding(s) in scope, %d below the threshold, %d blocking" % (t["name"], t.get("findings", 0), t.get("below_threshold", 0), len(t.get("blocking", []))))
            else:
                L.append("- %s: %s (%s)" % (t["name"], t.get("status", "not run"), t.get("reason", "")))
        if not scan:
            L.append("- no scan record found")
    L += ["", "## Files changed since slice start", "",
          "Added: " + (", ".join(added) or "none"), "", "Modified: " + (", ".join(modified) or "none"), "", "Deleted: " + (", ".join(deleted) or "none"), ""]
    if s.get("base_commit"):
        gs = git_stat(s["base_commit"])
        L += ["Git diff stat against the slice base commit %s (tracked files only; new files appear under Added):" % s["base_commit"][:10],
              "", "```", gs or "(no changes to tracked files)", "```", ""]
    else:
        L += ["No git base commit recorded. Commit locked tests before implementation so a git diff shows source only.", ""]
    L += ["## Attempts", ""] + ["- %s: %d" % (k, s["stages"][k].get("attempts", 0)) for k in s["order"] if k not in HUMAN]
    if "impact" in s["stages"] and s["stages"]["impact"].get("outside"):
        L += ["", "Impact analysis named files outside allowed paths: " + ", ".join(s["stages"]["impact"]["outside"])]
    L += ["", "## Reviewer report", "", report_text("review") or "(missing)", "", "## Critic report", "", report_text("critic") or "(missing)"]
    (REPORTS / "review_packet.md").write_text("\n".join(L) + "\n")


# ---------------------------------------------------------------- baseline
def cmd_baseline(a):
    rc, cases, tail = run_tests("baseline")
    failing = sorted(c["id"] for c in cases if c["status"] in ("failed", "error"))
    if rc not in (0, 5) and not failing:
        out("STATUS: FAILED baseline run could not execute tests (exit %d). Fix the test command or environment first. Tail:\n%s" % (rc, tail), 1)
    save_json(RUNS / "baseline_run.json", {"total": len(cases), "failing": failing, "at": now()})
    out("STATUS: OK baseline run: %d tests, %d failing. Failing: %s. The person must review this and run approve.sh accept-baseline to record the failures as known and pre-existing."
        % (len(cases), len(failing), ", ".join(failing[:20]) or "none"))


# ---------------------------------------------------------------- human commands
def human_only():
    if os.environ.get("PIPELINE_HUMAN_GATE") != "1":
        out("STATUS: REFUSED human gate commands run only through ./pipeline/scripts/approve.sh", 1)


def cmd_accept_baseline(a):
    human_only()
    b = load_json(RUNS / "baseline_run.json")
    if not b:
        out("STATUS: REFUSED no baseline run found. Run: python3 pipeline/scripts/pipeline.py baseline", 1)
    save_json(KNOWN_FAILURES, {"ids": b["failing"], "accepted": now(), "note": a.note})
    decision({"stage": "baseline", "decision": "accept", "known_failures": len(b["failing"]), "total_tests": b["total"], "note": a.note})
    out("STATUS: OK baseline accepted: %d known failures recorded out of %d tests" % (len(b["failing"]), b["total"]))


def cmd_approve(a):
    human_only()
    s = need()
    st = a.stage
    if st not in HUMAN:
        out("STATUS: REFUSED %s is not a human gate" % st, 1)
    x = s["stages"][st]
    if x["status"] != "awaiting":
        out("STATUS: REFUSED %s is not awaiting approval (status %s)" % (st, x["status"]), 1)
    mins = round((now() - x.get("since", now())) / 60, 1)
    if st == "spec_approval":
        cur = spec_hash(s["slice"])
        if cur != s.get("spec_sha_critic"):
            out("STATUS: REFUSED the spec or slice file changed since the critic reviewed it. Re-run the critic.", 1)
        if s["stages"]["critic"].get("high", 0) > 0 and not a.accept_findings:
            out("STATUS: REFUSED critic reported %d high findings. Fix the spec and re-run the critic, or pass --accept-findings." % s["stages"]["critic"]["high"], 1)
        arch = s["stages"].get("architect", {})
        if arch.get("open_questions", 0) > 0 and not a.accept_findings:
            out("STATUS: REFUSED the architect left %d open design questions (pipeline/reports/architect.md). Answer them and re-run the architect and critic, or pass --accept-findings." % arch["open_questions"], 1)
        s["spec_sha_approved"] = cur
    else:
        rc, cases, tail = run_tests("final")
        probs = suite_problems(rc, cases, tail)
        if probs:
            out("STATUS: REFUSED the suite does not pass at approval time: %s" % probs[0], 1)
        if tests_snapshot() != s["locked_tests"]:
            out("STATUS: REFUSED test files differ from the locked set", 1)
    x["status"] = "approved"
    log(s, "%s approved" % st)
    save_state(s)
    decision({"stage": st, "decision": "approve", "slice": s["slice"], "minutes_in_gate": mins, "note": a.note, "accepted_findings": bool(a.accept_findings),
              "adrs": s["stages"].get("architect", {}).get("adrs", []) if st == "spec_approval" else []})
    out("STATUS: OK %s approved after %s minutes" % (st, mins))


def cmd_reject(a):
    human_only()
    s = need()
    st = a.stage
    if st not in HUMAN or s["stages"][st]["status"] != "awaiting":
        out("STATUS: REFUSED %s is not awaiting a decision" % st, 1)
    mins = round((now() - s["stages"][st].get("since", now())) / 60, 1)
    if st == "spec_approval":
        s["stages"]["spec_approval"] = {"status": "pending", "attempts": 0}
        s["stages"]["critic"]["status"] = "pending"
    else:
        for k in ("final_approval", "review", "implement"):
            s["stages"][k]["status"] = "pending"
            if k != "review":
                s["stages"][k]["attempts"] = 0
        (REPORTS / "human_feedback.md").write_text("# Human feedback on the last attempt\n\n%s\n" % a.note)
    log(s, "%s rejected" % st)
    save_state(s)
    decision({"stage": st, "decision": "reject", "slice": s["slice"], "minutes_in_gate": mins, "note": a.note})
    out("STATUS: OK %s rejected, earlier stage reopened" % st)


def cmd_reset(a):
    human_only()
    s = need()
    if a.stage not in s["stages"]:
        out("STATUS: REFUSED unknown stage %s" % a.stage, 1)
    x = s["stages"][a.stage]
    x["status"] = "pending"
    x["attempts"] = 0
    log(s, "%s reset by human" % a.stage)
    save_state(s)
    decision({"stage": a.stage, "decision": "reset", "slice": s["slice"], "note": a.note})
    out("STATUS: OK %s reset to pending" % a.stage)


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    i = sub.add_parser("init")
    i.add_argument("--slice", required=True)
    i.add_argument("--reqs")
    i.add_argument("--force", action="store_true")
    i.add_argument("--branch", action="store_true", help="create git branch slice/<name>")
    sub.add_parser("status")
    sub.add_parser("baseline")
    for n in ("start", "finish"):
        sub.add_parser(n).add_argument("stage")
    for n in ("approve", "reject", "reset"):
        h = sub.add_parser(n)
        h.add_argument("stage")
        h.add_argument("--note", default="")
        h.add_argument("--accept-findings", action="store_true")
    sub.add_parser("accept-baseline").add_argument("--note", default="")
    a = p.parse_args()
    {"init": cmd_init, "status": cmd_status, "start": cmd_start, "finish": cmd_finish, "baseline": cmd_baseline,
     "approve": cmd_approve, "reject": cmd_reject, "reset": cmd_reset, "accept-baseline": cmd_accept_baseline}[a.cmd](a)


if __name__ == "__main__":
    main()
