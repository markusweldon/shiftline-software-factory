#!/usr/bin/env python3
"""Self-test. Copies the scaffold to a temp dir and simulates the agents by writing files directly.
Exercises the state machine, scope checks, test locking, baseline and new requirements, known failures,
amend lists, per-slice paths, the optional impact and architect stages, git mode, the installer, and all hooks.
Run: python3 pipeline/selftest/run.py
"""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SRC_ROOT = Path(__file__).resolve().parents[2]
SPEC = """# Sample
- REQ-001 [test] The system shall lowercase all letters in the slug.
- REQ-002 [test] The system shall replace each space with a hyphen.
- REQ-003 [inspection] The system shall not use third-party libraries.
"""
GOOD_TESTS = """def test_req_001_lowercases():
    from src.slug import slugify
    assert slugify("AbC") == "abc"


def test_req_002_spaces():
    from src.slug import slugify
    assert slugify("a b") == "a-b"
"""
GOOD_IMPL = 'def slugify(s):\n    return s.strip().lower().replace(" ", "-")\n'
BAD_IMPL = 'def slugify(s):\n    return s\n'
CRITIC_OK = "# Requirements critique\nChecked all.\nHIGH_FINDINGS: 0\n"
REVIEW_OK = "# Review\nVERDICT: pass\nBLOCKERS: 0\n"
LEGACY = "def test_legacy_ok():\n    from src.slug import slugify\n    assert slugify('A') == 'a'\n\n\ndef test_legacy_known_fail():\n    assert False\n"

results = []


def check(name, cond, detail=""):
    results.append(bool(cond))
    print("%s  %s%s" % ("PASS" if cond else "FAIL", name, ("  [%s]" % detail) if (detail and not cond) else ""))


class Proj:
    def __init__(self, max_attempts=3):
        self.d = Path(tempfile.mkdtemp(prefix="pipe-selftest-"))
        shutil.copytree(SRC_ROOT, self.d, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns(".git", "__pycache__", "runs", "state.json", "decisions.log",
                                                      "known_failures.json", "*.pyc", ".pytest_cache", "install.py"))
        self.cfgset(max_attempts=max_attempts)
        (self.d / "specs/SPEC.md").write_text(SPEC)
        for f in ("src/.gitkeep", "tests/.gitkeep"):
            (self.d / f).unlink(missing_ok=True)

    def cfgset(self, **kw):
        p = self.d / "pipeline/config.json"
        c = json.loads(p.read_text())
        c.update(kw)
        p.write_text(json.dumps(c))

    def w(self, rel, text):
        p = self.d / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text)

    def state(self):
        return json.loads((self.d / "pipeline/state.json").read_text())

    def pl(self, *args, human=False):
        script = ["bash", "pipeline/scripts/approve.sh"] if human else ["python3", "pipeline/scripts/pipeline.py"]
        r = subprocess.run(script + list(args), cwd=self.d, capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr

    def hook(self, name, agent, tool, path=None, sub=None, key="file_path"):
        ti = {}
        if path is not None:
            ti[key] = path
        if sub:
            ti["subagent_type"] = sub
        payload = {"tool_name": tool, "tool_input": ti}
        if agent:
            payload["agent_type"] = agent
        r = subprocess.run(["python3", ".claude/hooks/%s.py" % name], cwd=self.d, input=json.dumps(payload), capture_output=True, text=True)
        return r.returncode

    # fast-forward helpers
    def to_spec_gate(self):
        assert self.pl("init", "--slice", "S01")[0] == 0
        self.critic_cycle()

    def critic_cycle(self):
        assert self.pl("start", "critic")[0] == 0
        self.w("pipeline/reports/critic.md", CRITIC_OK)
        assert self.pl("finish", "critic")[0] == 0

    def to_tests_started(self):
        self.to_spec_gate()
        assert self.pl("approve", "spec_approval", "--note", "ok", human=True)[0] == 0
        assert self.pl("start", "tests")[0] == 0

    def to_tests_done(self):
        self.to_tests_started()
        self.w("tests/test_slug.py", GOOD_TESTS)
        self.w("pipeline/reports/tests.md", "tests")
        assert self.pl("finish", "tests")[0] == 0

    def to_impl_started(self):
        self.to_tests_done()
        assert self.pl("start", "implement")[0] == 0


# ------------------------------------------------------------------ greenfield
def t_happy_path_and_hooks():
    p = Proj()
    check("hook: main may write the spec", p.hook("role_guard", None, "Write", "specs/SPEC.md") == 0)
    check("hook: main may not write src", p.hook("role_guard", None, "Write", "src/a.py") == 2)
    check("hook: protected state file blocked", p.hook("role_guard", None, "Write", "pipeline/state.json") == 2)
    check("hook: known_failures.json protected", p.hook("role_guard", None, "Write", "pipeline/known_failures.json") == 2)
    check("hook: path outside project blocked", p.hook("role_guard", None, "Write", "/etc/passwd") == 2)
    check("hook: dot-dot escape blocked", p.hook("role_guard", None, "Write", "src/../../x.py") == 2)
    check("hook: unknown role blocked", p.hook("role_guard", "general-purpose", "Write", "src/a.py") == 2)
    check("hook: subagent write blocked when stage not running", p.hook("role_guard", "implementer", "Write", "src/a.py") == 2)
    check("gate: launch blocked with no state", p.hook("gate_guard", None, "Agent", sub="implementer") == 2)
    p.to_spec_gate()
    check("gate: implementer launch blocked before its stage", p.hook("gate_guard", None, "Agent", sub="implementer") == 2)
    check("gate: impact-analyst blocked when stage not enabled", p.hook("gate_guard", None, "Agent", sub="impact-analyst") == 2)
    check("gate: Explore helper allowed", p.hook("gate_guard", None, "Agent", sub="Explore") == 0)
    check("gate: arbitrary subagent type blocked", p.hook("gate_guard", None, "Agent", sub="general-purpose") == 2)
    rc, o = p.pl("start", "tests")
    check("start tests refused before spec approval", rc == 1, o)
    rc, o = p.pl("approve", "spec_approval")
    check("direct python approve refused (no human gate)", rc == 1 and "approve.sh" in o, o)
    check("approve via approve.sh works", p.pl("approve", "spec_approval", "--note", "ok", human=True)[0] == 0)
    check("hook: spec locked after approval", p.hook("role_guard", None, "Write", "specs/SPEC.md") == 2)
    p.pl("start", "tests")
    check("gate: test-author launch allowed while running", p.hook("gate_guard", None, "Agent", sub="test-author") == 0)
    check("hook: test-author may write tests", p.hook("role_guard", "test-author", "Write", "tests/test_x.py") == 0)
    check("hook: test-author may not write src", p.hook("role_guard", "test-author", "Write", "src/x.py") == 2)
    p.w("tests/test_slug.py", GOOD_TESTS)
    p.w("pipeline/reports/tests.md", "t")
    rc, o = p.pl("finish", "tests")
    check("tests finish: red check passes and tests lock", rc == 0 and "locked" in o, o)
    check("start implement ok", p.pl("start", "implement")[0] == 0)
    check("hook: implementer may write src", p.hook("role_guard", "implementer", "Write", "src/slug.py") == 0)
    check("hook: implementer may not write tests", p.hook("role_guard", "implementer", "Edit", "tests/test_slug.py") == 2)
    p.w("src/slug.py", GOOD_IMPL)
    p.w("pipeline/reports/implement.md", "i")
    rc, o = p.pl("finish", "implement")
    check("implement finish: script verifies tests pass", rc == 0, o)
    check("start review ok", p.pl("start", "review")[0] == 0)
    p.w("pipeline/reports/review.md", REVIEW_OK)
    rc, o = p.pl("finish", "review")
    check("review finish: awaits final approval, packet built", rc == 0 and (p.d / "pipeline/reports/review_packet.md").exists(), o)
    pk = (p.d / "pipeline/reports/review_packet.md").read_text()
    check("packet lists the inspection requirement for the human", "REQ-003" in pk and "[ ]" in pk)
    check("final approval works", p.pl("approve", "final_approval", "--note", "ok", human=True)[0] == 0)
    log = (p.d / "pipeline/decisions.log").read_text().splitlines()
    check("decision log has two entries with minutes", len(log) == 2 and "minutes_in_gate" in log[-1])
    # second slice
    check("hook: spec writable again after final approval", p.hook("role_guard", None, "Write", "specs/SPEC.md") == 0)
    p.w("specs/SPEC.md", SPEC + "- REQ-004 [test] The system shall trim surrounding whitespace.\n")
    rc, o = p.pl("init", "--slice", "S02", "--reqs", "REQ-004")
    check("second slice inits and carries locked tests", rc == 0 and "1 existing test files locked" in o, o)
    check("old slice archived", (p.d / "pipeline/runs/archive-S01/state.json").exists())


def t_critic_high():
    p = Proj()
    p.pl("init", "--slice", "S01")
    p.pl("start", "critic")
    p.w("pipeline/reports/critic.md", "HIGH_FINDINGS: 2\n")
    p.pl("finish", "critic")
    rc, o = p.pl("approve", "spec_approval", human=True)
    check("approval refused with high findings", rc == 1 and "high findings" in o, o)
    rc, o = p.pl("approve", "spec_approval", "--accept-findings", "--note", "known", human=True)
    check("approval allowed with explicit --accept-findings", rc == 0, o)
    p2 = Proj()
    p2.to_spec_gate()
    p2.w("specs/SPEC.md", SPEC + "- REQ-004 [test] The system shall strip tabs.\n")
    rc, o = p2.pl("approve", "spec_approval", human=True)
    check("approval refused when spec changed after critic", rc == 1 and "changed" in o, o)


def t_scope_violation():
    p = Proj()
    p.to_tests_started()
    p.w("tests/test_slug.py", GOOD_TESTS)
    p.w("pipeline/reports/tests.md", "t")
    p.w("src/slug.py", GOOD_IMPL)
    rc, o = p.pl("finish", "tests")
    check("scope violation in tests stage escalates (exit 3)", rc == 3 and "SCOPE VIOLATION" in o, o)


def t_vacuous_and_missing():
    p = Proj()
    p.to_tests_started()
    p.w("tests/test_slug.py", "def test_req_001_trivial():\n    assert True\n")
    p.w("pipeline/reports/tests.md", "t")
    rc, o = p.pl("finish", "tests")
    check("vacuous test rejected by red check", rc == 1 and "already pass" in o, o)
    check("missing REQ-002 coverage reported", "REQ-002" in o, o)
    check("failed tests stage returns to pending", p.state()["stages"]["tests"]["status"] == "pending")


def t_tamper():
    p = Proj()
    p.to_impl_started()
    p.w("src/slug.py", GOOD_IMPL)
    p.w("tests/test_slug.py", GOOD_TESTS.replace('"abc"', "slugify('AbC')"))
    p.w("pipeline/reports/implement.md", "i")
    rc, o = p.pl("finish", "implement")
    check("test tampering escalates (exit 3)", rc == 3 and ("TAMPERING" in o or "SCOPE" in o), o)


def t_retry_limit():
    p = Proj(max_attempts=2)
    p.to_impl_started()
    p.w("src/slug.py", BAD_IMPL)
    p.w("pipeline/reports/implement.md", "i")
    rc, o = p.pl("finish", "implement")
    check("first failing attempt is retryable (exit 1)", rc == 1, o)
    p.pl("start", "implement")
    rc, o = p.pl("finish", "implement")
    check("attempt limit escalates (exit 3)", rc == 3 and "ESCALATED" in o, o)
    rc, o = p.pl("start", "implement")
    check("escalated stage cannot restart", rc == 3, o)
    check("human reset reopens it", p.pl("reset", "implement", "--note", "retry", human=True)[0] == 0)


def t_review_fail_loops_back():
    p = Proj()
    p.to_impl_started()
    p.w("src/slug.py", GOOD_IMPL)
    p.w("pipeline/reports/implement.md", "i")
    p.pl("finish", "implement")
    p.pl("start", "review")
    p.w("pipeline/reports/review.md", "VERDICT: fail\nBLOCKERS: 1\n")
    rc, o = p.pl("finish", "review")
    check("review failure reopens implement", rc == 1 and p.state()["stages"]["implement"]["status"] == "pending", o)


def t_spec_format():
    p = Proj()
    p.w("specs/SPEC.md", "- REQ-001 [test] The system lowercases things.\n- REQ-001 [test] The system shall dup.\n- REQ-002 [magic] The system shall x.\n"
                         "- REQ-003 [inspection, baseline] The system shall y.\n- REQ-004 [test, odd] The system shall z.\n")
    rc, o = p.pl("init", "--slice", "S01")
    check("init rejects bad spec lines", rc == 1 and "shall" in o and "duplicate" in o and "unknown verification" in o, o)
    check("init rejects baseline without test method and unknown kind", "not test" in o and "unknown kind" in o, o)


# ------------------------------------------------------------------ brownfield
BF_SPEC = """# Existing slug library
- REQ-001 [test, baseline] The system shall lowercase all letters in the slug.
- REQ-002 [test, baseline] The system shall replace each space with a hyphen.
- REQ-003 [test] The system shall replace each underscore with a hyphen.
"""
BF_IMPL_NEW = 'def slugify(s):\n    return s.strip().lower().replace(" ", "-").replace("_", "-")\n'


def t_brownfield():
    p = Proj()
    p.cfgset(require_baseline=True)
    p.w("src/slug.py", GOOD_IMPL)
    p.w("tests/test_legacy.py", LEGACY)
    p.w("specs/SPEC.md", BF_SPEC)
    p.w("specs/slices/S01.json", json.dumps({"reqs": ["REQ-001", "REQ-002", "REQ-003"], "allowed_paths": ["lib/slug_helpers.py"]}))
    rc, o = p.pl("init", "--slice", "S01")
    check("init refused until a baseline is accepted", rc == 1 and "baseline" in o, o)
    rc, o = p.pl("baseline")
    check("baseline run reports the pre-existing failure", rc == 0 and "1 failing" in o, o)
    rc, o = p.pl("accept-baseline")
    check("accept-baseline refused without the human gate", rc == 1 and "approve.sh" in o, o)
    rc, o = p.pl("accept-baseline", "--note", "known legacy failure", human=True)
    kf = json.loads((p.d / "pipeline/known_failures.json").read_text())
    check("accept-baseline records known failures", rc == 0 and len(kf["ids"]) == 1, o)
    rc, o = p.pl("init", "--slice", "S01")
    check("init succeeds and locks existing tests", rc == 0 and "1 existing test files locked" in o, o)
    check("slice metadata read into state", p.state()["slice_meta"]["allowed_paths"] == ["lib/slug_helpers.py"])
    p.critic_cycle()
    check("spec approved", p.pl("approve", "spec_approval", "--note", "ok", human=True)[0] == 0)
    p.pl("start", "tests")
    check("hook: locked legacy test not writable by test-author", p.hook("role_guard", "test-author", "Edit", "tests/test_legacy.py") == 2)
    check("hook: test-author may add a new test file", p.hook("role_guard", "test-author", "Write", "tests/test_slug.py") == 0)
    # first attempt: wrong characterization of REQ-002 and a vacuous REQ-003
    p.w("tests/test_slug.py", """def test_req_001_lower():
    from src.slug import slugify
    assert slugify("AbC") == "abc"


def test_req_002_spaces():
    from src.slug import slugify
    assert slugify("a b") == "a_b"


def test_req_003_underscore():
    from src.slug import slugify
    assert slugify("A_B") == "a_b"
""")
    p.w("pipeline/reports/tests.md", "t")
    rc, o = p.pl("finish", "tests")
    check("baseline test failing against current code is rejected", rc == 1 and "baseline REQ-002" in o, o)
    check("new requirement test that already passes is rejected", "REQ-003" in o and "already pass" in o, o)
    p.pl("start", "tests")
    p.w("tests/test_slug.py", """def test_req_001_lower():
    from src.slug import slugify
    assert slugify("AbC") == "abc"


def test_req_002_spaces():
    from src.slug import slugify
    assert slugify("a b") == "a-b"


def test_req_003_underscore():
    from src.slug import slugify
    assert slugify("a_b") == "a-b"
""")
    rc, o = p.pl("finish", "tests")
    check("baseline passes and new fails: tests stage accepted", rc == 0, o)
    p.pl("start", "implement")
    check("hook: implementer may write the slice's extra allowed path", p.hook("role_guard", "implementer", "Write", "lib/slug_helpers.py") == 0)
    check("hook: implementer may not write other paths outside src", p.hook("role_guard", "implementer", "Write", "lib/other.py") == 2)
    p.w("src/slug.py", BF_IMPL_NEW)
    p.w("lib/slug_helpers.py", "X = 1\n")
    p.w("pipeline/reports/implement.md", "i")
    rc, o = p.pl("finish", "implement")
    check("known pre-existing failure does not block verification", rc == 0, o)
    p.pl("start", "review")
    p.w("pipeline/reports/review.md", REVIEW_OK)
    check("review finishes", p.pl("finish", "review")[0] == 0)
    pk = (p.d / "pipeline/reports/review_packet.md").read_text()
    check("packet shows kind and known failures", "baseline" in pk and "Known pre-existing failures accepted: 1" in pk)
    rc, o = p.pl("approve", "final_approval", "--note", "ok", human=True)
    check("final approval passes with the known failure present", rc == 0, o)


def t_unknown_failure_blocks():
    p = Proj()
    p.w("tests/test_legacy.py", "def test_legacy_broken():\n    assert False\n")
    p.to_impl_started()
    p.w("src/slug.py", GOOD_IMPL)
    p.w("pipeline/reports/implement.md", "i")
    rc, o = p.pl("finish", "implement")
    check("failing existing test not in known_failures blocks implement", rc == 1 and "unexpected failing" in o, o)


def t_implement_scope_in_brownfield():
    p = Proj()
    p.w("specs/slices/S01.json", json.dumps({"allowed_paths": ["lib/ok.py"]}))
    p.to_impl_started()
    p.w("src/slug.py", GOOD_IMPL)
    p.w("lib/ok.py", "A = 1\n")
    p.w("lib/sneaky.py", "B = 2\n")
    p.w("pipeline/reports/implement.md", "i")
    rc, o = p.pl("finish", "implement")
    check("write outside slice allowed_paths escalates", rc == 3 and "lib/sneaky.py" in o and "lib/ok.py" not in o.split("allowed paths:")[1], o)


OLD_TEST = "def test_req_001_old_behavior():\n    from src.slug import slugify\n    assert slugify('A B') == 'a-b'\n"
AMEND_SPEC = "- REQ-001 [withdrawn] The system shall replace spaces with hyphens.\n- REQ-002 [test] The system shall replace each space with an underscore.\n"
NEW_TEST_AMENDED = "def test_req_002_new_behavior():\n    from src.slug import slugify\n    assert slugify('A B') == 'a_b'\n"


def amend_project(slice_json):
    p = Proj()
    p.w("specs/SPEC.md", AMEND_SPEC)
    p.w("src/slug.py", GOOD_IMPL)
    p.w("tests/test_old.py", OLD_TEST)
    p.w("specs/slices/S01.json", json.dumps(slice_json))
    return p


def t_amend():
    p = amend_project({"reqs": ["REQ-002"], "supersedes": ["REQ-001"], "amend_tests": ["tests/test_old.py"]})
    rc, o = p.pl("init", "--slice", "S01")
    check("slice with superseded withdrawn requirement inits", rc == 0, o)
    p.critic_cycle()
    p.pl("approve", "spec_approval", "--note", "ok", human=True)
    rc, o = p.pl("start", "tests")
    check("start tests prompt lists amendable tests", "tests/test_old.py" in o and "REQ-001" in o, o)
    check("hook: amend-listed locked test is writable", p.hook("role_guard", "test-author", "Edit", "tests/test_old.py") == 0)
    p.w("tests/test_old.py", NEW_TEST_AMENDED)
    p.w("pipeline/reports/tests.md", "t")
    rc, o = p.pl("finish", "tests")
    check("amended existing test accepted and relocked", rc == 0, o)
    p.pl("start", "implement")
    p.w("src/slug.py", 'def slugify(s):\n    return s.strip().lower().replace(" ", "_")\n')
    p.w("pipeline/reports/implement.md", "i")
    check("implement verifies against the amended test", p.pl("finish", "implement")[0] == 0)
    p.pl("start", "review")
    p.w("pipeline/reports/review.md", REVIEW_OK)
    p.pl("finish", "review")
    pk = (p.d / "pipeline/reports/review_packet.md").read_text()
    check("packet flags amended tests and superseded requirements", "tests/test_old.py" in pk and "REQ-001" in pk and "amended" in pk)

    q = amend_project({"reqs": ["REQ-002"], "supersedes": ["REQ-001"]})
    q.pl("init", "--slice", "S01")
    q.critic_cycle()
    q.pl("approve", "spec_approval", "--note", "ok", human=True)
    q.pl("start", "tests")
    check("hook: locked test not in amend list is blocked", q.hook("role_guard", "test-author", "Edit", "tests/test_old.py") == 2)
    q.w("tests/test_old.py", NEW_TEST_AMENDED)
    q.w("pipeline/reports/tests.md", "t")
    rc, o = q.pl("finish", "tests")
    check("changing a locked test without an amend entry escalates", rc == 3 and "TAMPERING" in o, o)

    r = amend_project({"reqs": ["REQ-002"], "supersedes": ["REQ-001"]})
    r.pl("init", "--slice", "S01")
    r.critic_cycle()
    r.pl("approve", "spec_approval", "--note", "ok", human=True)
    r.pl("start", "tests")
    r.w("tests/test_new.py", NEW_TEST_AMENDED)
    r.w("pipeline/reports/tests.md", "t")
    rc, o = r.pl("finish", "tests")
    check("stale test referencing a withdrawn requirement is flagged", rc == 1 and "withdrawn" in o, o)


def t_slice_validation():
    p = Proj()
    p.w("specs/slices/S01.json", json.dumps({"reqs": ["REQ-001"], "supersedes": ["REQ-002"], "allowed_paths": ["../escape/**"]}))
    rc, o = p.pl("init", "--slice", "S01")
    check("slice file: superseded id must be withdrawn", rc == 1 and "must exist in the spec marked [withdrawn]" in o, o)
    check("slice file: path escaping the project rejected", "inside the project" in o, o)
    p.w("specs/slices/S01.json", "{not json")
    rc, o = p.pl("init", "--slice", "S01")
    check("slice file: invalid JSON rejected", rc == 1 and "not valid JSON" in o, o)


def t_slice_edit_blocks_approval():
    p = Proj()
    p.w("specs/slices/S01.json", json.dumps({"reqs": ["REQ-001"]}))
    p.to_spec_gate()
    p.w("specs/slices/S01.json", json.dumps({"reqs": ["REQ-001"], "allowed_paths": ["src/**", "**"]}))
    rc, o = p.pl("approve", "spec_approval", human=True)
    check("editing the slice file after the critic blocks approval", rc == 1 and "changed" in o, o)


# ------------------------------------------------------------------ read guard
def t_read_guard():
    p = Proj()
    ta = lambda tool, path, key="file_path": p.hook("read_guard", "test-author", tool, path, key=key)  # noqa: E731
    check("read: test-author blocked from src file", ta("Read", "src/x.py") == 2)
    check("read: test-author may read an interface stub in src", ta("Read", "src/api.pyi") == 0)
    check("read: test-author may read docs", ta("Read", "docs/interfaces.md") == 0)
    check("read: test-author may read tests", ta("Read", "tests/test_x.py") == 0)
    check("read: test-author Grep on src blocked", ta("Grep", "src", "path") == 2)
    check("read: test-author Grep with no path blocked", p.hook("read_guard", "test-author", "Grep") == 2)
    check("read: test-author Glob on project root blocked", ta("Glob", ".", "path") == 2)
    check("read: test-author Grep on docs allowed", ta("Grep", "docs", "path") == 0)
    check("read: implementer may read src", p.hook("read_guard", "implementer", "Read", "src/x.py") == 0)
    check("read: main session may read src", p.hook("read_guard", None, "Read", "src/x.py") == 0)
    check("read: path outside project blocked for test-author", ta("Read", "/etc/passwd") == 2)


# ------------------------------------------------------------------ impact stage
def t_impact_stage():
    p = Proj()
    p.cfgset(impact_stage=True)
    check("init with impact stage", p.pl("init", "--slice", "S01")[0] == 0)
    check("order starts with impact", p.state()["order"][0] == "impact")
    rc, o = p.pl("start", "critic")
    check("critic cannot start before impact is done", rc == 1, o)
    p.pl("start", "impact")
    check("gate: impact-analyst launch allowed while running", p.hook("gate_guard", None, "Agent", sub="impact-analyst") == 0)
    check("hook: impact-analyst may write its report", p.hook("role_guard", "impact-analyst", "Write", "pipeline/reports/impact.md") == 0)
    check("hook: impact-analyst may not write src", p.hook("role_guard", "impact-analyst", "Write", "src/a.py") == 2)
    p.w("pipeline/reports/impact.md", "# Impact\n- TOUCH: src/slug.py (main logic)\n- TOUCH: lib/unlisted.py (helper)\n")
    rc, o = p.pl("finish", "impact")
    check("impact finish warns about files outside allowed paths", rc == 0 and "lib/unlisted.py" in o and "WARNING" in o, o)
    p.critic_cycle()
    check("critic reachable after impact", p.state()["stages"]["spec_approval"]["status"] == "awaiting")


# ------------------------------------------------------------------ git mode
def git(p, *a):
    return subprocess.run(["git", "-c", "user.email=t@t", "-c", "user.name=t"] + list(a), cwd=p.d, capture_output=True, text=True)


def t_git_mode():
    p = Proj()
    p.w(".gitignore", "build/\npipeline/runs/\n__pycache__/\n.pytest_cache/\n")
    git(p, "init", "-q")
    git(p, "add", "-A")
    git(p, "commit", "-q", "-m", "base")
    rc, o = p.pl("init", "--slice", "S01")
    check("git: init records the base commit", rc == 0 and p.state()["base_commit"], o)
    p.critic_cycle()
    p.pl("approve", "spec_approval", "--note", "ok", human=True)
    p.pl("start", "tests")
    p.w("build/out.o", "binary")
    p.w("tests/test_slug.py", GOOD_TESTS)
    p.w("pipeline/reports/tests.md", "t")
    rc, o = p.pl("finish", "tests")
    check("git: gitignored build output is not a scope violation", rc == 0, o)
    p.pl("start", "implement")
    p.w("src/slug.py", GOOD_IMPL)
    p.w("pipeline/reports/implement.md", "i")
    check("git: implement verifies", p.pl("finish", "implement")[0] == 0)
    p.pl("start", "review")
    p.w("pipeline/reports/review.md", REVIEW_OK)
    p.pl("finish", "review")
    pk = (p.d / "pipeline/reports/review_packet.md").read_text()
    check("git: packet shows the diff stat section", "Git diff stat against the slice base commit" in pk)
    check("git: build output not listed as a changed file", "build/out.o" not in pk)
    rc, o = p.pl("init", "--slice", "S03", "--branch", "--force")
    check("git: --branch creates slice/<name>", rc == 0 and git(p, "rev-parse", "--abbrev-ref", "HEAD").stdout.strip() == "slice/S03", o)
    r = Proj()
    rc, o = r.pl("init", "--slice", "S01", "--branch")
    check("--branch without git is refused", rc == 1, o)


# ------------------------------------------------------------------ architect stage
ARCH_DOC = "# Architecture\n## Components\n- slug: builds slugs\n## Constraints\n- no third-party libraries\n"
ADR_OK = ("# ADR-0001: Single slug module\nStatus: proposed\n## Context\nSmall library.\n## Decision\nOne module.\n"
          "## Alternatives considered\nA package per rule; rejected, too heavy.\n## Consequences\nEasy to read, harder to split later.\n")
ADR_BAD = "# ADR-0001: Single slug module\nStatus: proposed\n## Context\nSmall library.\n"
ARCH_REPORT = ("# Architecture report\n## Allocation\n- REQ-001 -> src/slug.py\n- REQ-002 -> src/slug.py\n- REQ-003 -> whole repo\n"
               "## Decisions\n- ADR-0001\n## Open design questions\n- Q: pick a separator?\nOPEN_QUESTIONS: %d\n")


def arch_write(p, open_q=0, adr=ADR_OK, report=True):
    p.w("docs/architecture.md", ARCH_DOC)
    p.w("docs/adr/0001-single-module.md", adr)
    if report:
        p.w("pipeline/reports/architect.md", ARCH_REPORT % open_q)


def t_architect_stage():
    p = Proj()
    p.cfgset(impact_stage=True, architect_stage=True)
    check("init with impact and architect stages", p.pl("init", "--slice", "S01")[0] == 0)
    check("order is impact, architect, critic", p.state()["order"][:3] == ["impact", "architect", "critic"])
    p.pl("start", "impact")
    p.w("pipeline/reports/impact.md", "# Impact\n- TOUCH: src/slug.py\n")
    check("impact finishes", p.pl("finish", "impact")[0] == 0)
    rc, o = p.pl("start", "critic")
    check("critic cannot start before the architect is done", rc == 1, o)
    rc, o = p.pl("start", "architect")
    check("architect starts and names the design docs", rc == 0 and "docs/architecture.md" in o, o)
    check("gate: architect launch allowed while running", p.hook("gate_guard", None, "Agent", sub="architect") == 0)
    check("hook: architect may write architecture.md", p.hook("role_guard", "architect", "Write", "docs/architecture.md") == 0)
    check("hook: architect may write ADRs", p.hook("role_guard", "architect", "Write", "docs/adr/0001-x.md") == 0)
    check("hook: architect may write its report", p.hook("role_guard", "architect", "Write", "pipeline/reports/architect.md") == 0)
    check("hook: architect may not write source", p.hook("role_guard", "architect", "Write", "src/x.py") == 2)
    check("hook: architect may not write the spec", p.hook("role_guard", "architect", "Write", "specs/SPEC.md") == 2)
    check("hook: architect may not write interfaces.md", p.hook("role_guard", "architect", "Write", "docs/interfaces.md") == 2)
    check("hook: critic may not write architecture.md", p.hook("role_guard", "requirements-critic", "Write", "docs/architecture.md") == 2)
    p.w("pipeline/reports/architect.md", ARCH_REPORT % 1)
    rc, o = p.pl("finish", "architect")
    check("architect finish rejects missing architecture.md", rc == 1 and "docs/architecture.md is missing" in o, o)
    p.pl("start", "architect")
    arch_write(p, 1, adr=ADR_BAD)
    rc, o = p.pl("finish", "architect")
    check("architect finish rejects an ADR missing sections", rc == 1 and "lacks" in o and "Decision" in o, o)
    p.pl("start", "architect")
    p.w("pipeline/reports/architect.md", ARCH_REPORT.replace("- REQ-002 -> src/slug.py\n", "") % 1)
    rc, o = p.pl("finish", "architect")
    check("the bad ADR is still caught on a retry that does not touch it, and unallocated requirements are reported",
          rc == 1 and "lacks" in o and "REQ-002" in o, o)
    p.pl("start", "architect")
    arch_write(p, 1)
    rc, o = p.pl("finish", "architect")
    check("architect finishes with one open question", rc == 0 and "OPEN_QUESTIONS=1" in o, o)
    p.critic_cycle()
    rc, o = p.pl("approve", "spec_approval", human=True)
    check("approval refused while design questions are open", rc == 1 and "open design questions" in o, o)
    rc, o = p.pl("approve", "spec_approval", "--accept-findings", "--note", "separator is a hyphen", human=True)
    check("approval allowed with explicit --accept-findings", rc == 0, o)
    last = json.loads((p.d / "pipeline/decisions.log").read_text().splitlines()[-1])
    check("decision log records the accepted ADRs", last["adrs"] == ["docs/adr/0001-single-module.md"], str(last))
    check("hook: architecture doc locked after approval", p.hook("role_guard", None, "Write", "docs/architecture.md") == 2)
    check("hook: new ADR locked after approval", p.hook("role_guard", None, "Write", "docs/adr/0002-y.md") == 2)
    check("hook: interfaces.md stays writable", p.hook("role_guard", None, "Write", "docs/interfaces.md") == 0)
    p.pl("start", "tests")
    p.w("tests/test_slug.py", GOOD_TESTS)
    p.w("pipeline/reports/tests.md", "t")
    p.pl("finish", "tests")
    rc, o = p.pl("start", "implement")
    check("implement prompt points at the architecture", "docs/architecture.md" in o and "dispute" in o, o)
    p.w("src/slug.py", GOOD_IMPL)
    p.w("pipeline/reports/implement.md", "i")
    p.pl("finish", "implement")
    rc, o = p.pl("start", "review")
    check("review prompt points at the architecture", "conformance" in o, o)
    p.w("pipeline/reports/review.md", REVIEW_OK)
    p.pl("finish", "review")
    pk = (p.d / "pipeline/reports/review_packet.md").read_text()
    check("packet has an architecture section with the ADR and accepted open questions",
          "## Architecture" in pk and "docs/adr/0001-single-module.md" in pk and "Open design questions accepted at the spec gate: 1" in pk)

    q = Proj()
    q.cfgset(architect_stage=True)
    q.pl("init", "--slice", "S01")
    q.pl("start", "architect")
    arch_write(q)
    q.w("src/sneaky.py", "x = 1\n")
    rc, o = q.pl("finish", "architect")
    check("architect writing source escalates", rc == 3 and "SCOPE VIOLATION" in o, o)

    r = Proj()
    r.cfgset(architect_stage=True)
    r.pl("init", "--slice", "S01")
    r.pl("start", "architect")
    arch_write(r)
    r.pl("finish", "architect")
    r.critic_cycle()
    r.w("docs/architecture.md", ARCH_DOC + "- added after the critic reviewed it\n")
    rc, o = r.pl("approve", "spec_approval", human=True)
    check("editing design docs after the critic blocks approval", rc == 1 and "changed" in o, o)
    check("approval with no open questions needs no flag", r.pl("start", "critic")[0] == 0)
    r.w("pipeline/reports/critic.md", CRITIC_OK)
    r.pl("finish", "critic")
    check("approval works after the critic re-reviews", r.pl("approve", "spec_approval", "--note", "ok", human=True)[0] == 0)



# ------------------------------------------------------------------ security scan stage
FAKE_SCAN = r"""import json, sys
out, mode = sys.argv[1], sys.argv[2]
if mode == "crash":
    print("auth failed: run snyk auth"); sys.exit(2)
if mode == "nosarif":
    sys.exit(0)
if mode == "unsupported":
    sys.exit(3)
where, score = {"clean": (None, 0), "high_src": ("src/slug.py", "8.1"), "high_other": ("vendor/old.py", "8.1"),
                "low_src": ("src/slug.py", "3.1"), "level_only": ("src/slug.py", None)}[mode]
results, rules = [], []
if where:
    rule = {"id": "python/Sqli"}
    if score:
        rule["properties"] = {"security-severity": score}
    rules.append(rule)
    results.append({"ruleId": "python/Sqli", "level": "error", "message": {"text": "Unsanitized input flows into a SQL query"},
                    "locations": [{"physicalLocation": {"artifactLocation": {"uri": where}, "region": {"startLine": 1}}}]})
json.dump({"version": "2.1.0", "runs": [{"tool": {"driver": {"name": "fake", "rules": rules}}, "results": results}]}, open(out, "w"))
sys.exit(1 if results else 0)
"""


def scan_project(mode, oss_mode="clean"):
    p = Proj()
    p.w("tools/fake_scan.py", FAKE_SCAN)
    p.w("vendor/old.py", "x = 1\n")
    p.cfgset(scan_stage=True, scan_fail_on="high", scan_tools=[
        {"name": "fake-code", "cmd": ["python3", "tools/fake_scan.py", "{sarif}", mode], "scope": "changed", "ok_exit": [0, 1], "skip_exit": [3]},
        {"name": "fake-oss", "cmd": ["python3", "tools/fake_scan.py", "{sarif}", oss_mode], "scope": "manifests", "manifests": ["requirements*.txt"],
         "ok_exit": [0, 1], "skip_exit": [3]}])
    p.to_impl_started()
    p.w("src/slug.py", GOOD_IMPL)
    p.w("pipeline/reports/implement.md", "i")
    return p


def t_scan_stage():
    p = scan_project("clean")
    rc, o = p.pl("finish", "implement")
    check("scan: clean scan lets implement pass", rc == 0 and "Security scan: no findings at or above high in fake-code" in o, o)
    scan = json.loads((p.d / "pipeline/runs/scan.json").read_text())
    check("scan: manifest-scoped tool skipped when no manifest changed", [t["status"] for t in scan["tools"]] == ["ran", "skipped"], scan)
    p.pl("start", "review")
    p.w("pipeline/reports/review.md", REVIEW_OK)
    p.pl("finish", "review")
    packet = (p.d / "pipeline/reports/review_packet.md").read_text()
    check("scan: packet has a security scan section", "## Security scan" in packet and "fake-code: 0 finding(s)" in packet, packet[-800:])

    p = scan_project("high_src")
    rc, o = p.pl("finish", "implement")
    check("scan: high finding in a changed file sends work back (exit 1)", rc == 1 and "python/Sqli at src/slug.py:1" in o, o)
    check("scan: implement returns to pending", p.state()["stages"]["implement"]["status"] == "pending")

    p = scan_project("high_other")
    rc, o = p.pl("finish", "implement")
    check("scan: finding in a file the slice did not touch is ignored", rc == 0, o)

    p = scan_project("low_src")
    rc, o = p.pl("finish", "implement")
    scan = json.loads((p.d / "pipeline/runs/scan.json").read_text())
    check("scan: low finding below the threshold passes and is counted", rc == 0 and scan["tools"][0]["below_threshold"] == 1, o)

    p = scan_project("level_only")
    rc, o = p.pl("finish", "implement")
    check("scan: SARIF level error without a score counts as high", rc == 1 and "high python/Sqli" in o, o)

    for mode, label in (("crash", "scanner error"), ("nosarif", "missing SARIF")):
        p = scan_project(mode)
        rc, o = p.pl("finish", "implement")
        check("scan: %s escalates instead of passing (exit 3)" % label, rc == 3 and "SCAN ERROR" in o, o)

    p = scan_project("unsupported")
    rc, o = p.pl("finish", "implement")
    check("scan: no supported project is recorded as skipped", rc == 0 and "every scanner skipped" in o, o)

    p = Proj()
    p.cfgset(scan_stage=True, scan_tools=[{"name": "nope", "cmd": ["definitely-not-a-scanner-xyz"], "scope": "changed"}])
    rc, o = p.pl("init", "--slice", "S01")
    check("scan: init refuses when the scanner is not installed", rc == 1 and "definitely-not-a-scanner-xyz" in o, o)


# ------------------------------------------------------------------ installer
def t_install():
    inst = SRC_ROOT / "install.py"
    if not inst.exists():
        print("(install.py not present here, skipping installer checks)")
        return
    tgt = Path(tempfile.mkdtemp(prefix="pipe-install-"))
    (tgt / ".claude").mkdir()
    (tgt / "src").mkdir()
    (tgt / "src/app.py").write_text("x = 1\n")
    (tgt / "README.md").write_text("mine\n")
    (tgt / "CLAUDE.md").write_text("# Existing\nkeep me\n")
    (tgt / ".gitignore").write_text("dist/\n")
    (tgt / ".claude/settings.json").write_text(json.dumps({
        "env": {"FOO": "1"},
        "permissions": {"allow": ["Bash(ls)"], "deny": ["Bash(rm -rf *)"]},
        "hooks": {"PreToolUse": [{"matcher": "Bash", "hooks": [{"type": "command", "command": "echo hi"}]}]}}))
    r = subprocess.run(["python3", str(inst), str(tgt)], capture_output=True, text=True)
    check("install runs", r.returncode == 0, r.stdout + r.stderr)
    s = json.loads((tgt / ".claude/settings.json").read_text())
    matchers = [e["matcher"] for e in s["hooks"]["PreToolUse"]]
    check("install keeps existing settings", s["env"]["FOO"] == "1" and s["permissions"]["allow"] == ["Bash(ls)"] and "Bash(rm -rf *)" in s["permissions"]["deny"] and "Bash" in matchers)
    check("install adds pipeline hooks and rules", {"Edit|Write|NotebookEdit", "Read|Grep|Glob", "Agent|Task"} <= set(matchers)
          and "CLAUDE_CODE_FORK_SUBAGENT" in s["env"] and any("approve.sh" in x for x in s["permissions"]["ask"]))
    check("install wrote a settings backup", (tgt / ".claude/settings.json.bak").exists())
    cm = (tgt / "CLAUDE.md").read_text()
    check("install appends to CLAUDE.md once and keeps content", "keep me" in cm and cm.count("agentic-pipeline:start") == 1)
    check("install leaves project README and source alone", (tgt / "README.md").read_text() == "mine\n" and (tgt / "src/app.py").read_text() == "x = 1\n")
    check("install copies agents, skills, scripts", (tgt / ".claude/agents/reviewer.md").exists() and (tgt / ".claude/skills/baseline/SKILL.md").exists()
          and (tgt / "pipeline/scripts/pipeline.py").exists() and (tgt / "pipeline/README.md").exists())
    pr = (tgt / "pipeline/README.md").read_text() if (tgt / "pipeline/README.md").exists() else ""
    check("install ships the text-only reference, no image links", pr.startswith("# Reference") and "<img" not in pr and "<picture" not in pr and "](docs/assets" not in pr)
    gi = (tgt / ".gitignore").read_text()
    check("install extends .gitignore", "dist/" in gi and "pipeline/runs/" in gi)
    check("install does not copy state or src and tests dirs", not (tgt / "pipeline/state.json").exists() and not (tgt / "tests").exists())
    before = (tgt / ".claude/settings.json").read_text()
    subprocess.run(["python3", str(inst), str(tgt)], capture_output=True, text=True)
    check("install is idempotent", (tgt / ".claude/settings.json").read_text() == before and (tgt / "CLAUDE.md").read_text().count("agentic-pipeline:start") == 1)
    r = subprocess.run(["python3", str(tgt / "pipeline/selftest/run.py")], capture_output=True, text=True)
    check("selftest passes from the installed copy", r.returncode == 0, r.stdout[-400:] + r.stderr[-400:])


if __name__ == "__main__":
    ALL = (t_happy_path_and_hooks, t_critic_high, t_scope_violation, t_vacuous_and_missing, t_tamper, t_retry_limit,
           t_review_fail_loops_back, t_spec_format, t_brownfield, t_unknown_failure_blocks, t_implement_scope_in_brownfield,
           t_amend, t_slice_validation, t_slice_edit_blocks_approval, t_read_guard, t_impact_stage, t_architect_stage, t_scan_stage,
           t_git_mode, t_install)
    only = set(sys.argv[1:])
    for f in ALL:
        if only and f.__name__ not in only:
            continue
        print("--", f.__name__)
        f()
    print("\n%d/%d checks passed" % (sum(results), len(results)))
    sys.exit(0 if all(results) else 1)
