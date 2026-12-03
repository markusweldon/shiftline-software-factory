"""Shared helpers for the pipeline script and the hooks. Standard library only."""
import hashlib
import json
import os
import re
import shutil
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PIPE = ROOT / "pipeline"
RUNS = PIPE / "runs"
REPORTS = PIPE / "reports"
STATE_FILE = PIPE / "state.json"
DECISIONS = PIPE / "decisions.log"
KNOWN_FAILURES = PIPE / "known_failures.json"

SNAPSHOT_SKIP_DIRS = {".git", "__pycache__", ".pytest_cache", "node_modules", ".venv", ".mypy_cache", ".ruff_cache"}
METHODS = {"test", "inspection", "analysis", "demonstration", "withdrawn"}
KINDS = {"new", "baseline"}
REQ_LINE = re.compile(r"^\s*[-*]\s*\**(REQ[-_]\d+)\**\s*\[([A-Za-z]+)(?:\s*,\s*([A-Za-z]+))?\]\s*(.+?)\s*$", re.I)
REQ_TOKEN = re.compile(r"req[-_](\d+)", re.I)


# ---------- json ----------
def load_json(p, default=None):
    p = Path(p)
    if not p.exists():
        return default
    return json.loads(p.read_text())


def save_json(p, obj):
    p = Path(p)
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(p.suffix + ".tmp")
    tmp.write_text(json.dumps(obj, indent=2, sort_keys=True))
    os.replace(tmp, p)


def cfg():
    return load_json(PIPE / "config.json")


def roles():
    return load_json(PIPE / "roles.json")


def load_state():
    return load_json(STATE_FILE)


def save_state(s):
    save_json(STATE_FILE, s)


def effective_write(agent, st):
    """Role write globs. The implementer also gets the slice's declared allowed_paths."""
    g = list(roles()["agents"][agent]["write"])
    if agent == "implementer" and st:
        g += st.get("slice_meta", {}).get("allowed_paths", [])
    return g


# ---------- paths and globs ----------
def glob_re(g):
    i, out = 0, ""
    while i < len(g):
        if g.startswith("**/", i):
            out += "(?:.*/)?"
            i += 3
        elif g.startswith("**", i):
            out += ".*"
            i += 2
        elif g[i] == "*":
            out += "[^/]*"
            i += 1
        elif g[i] == "?":
            out += "[^/]"
            i += 1
        else:
            out += re.escape(g[i])
            i += 1
    return re.compile("^" + out + "$")


def matches(rel, globs):
    return any(glob_re(g).match(rel) for g in globs)


def rel(path):
    """Project-relative posix path with symlinks resolved, or None if outside the project."""
    p = Path(path)
    if not p.is_absolute():
        p = ROOT / p
    try:
        return p.resolve().relative_to(ROOT.resolve()).as_posix()
    except ValueError:
        return None


# ---------- git ----------
def git_files():
    """Tracked plus untracked-not-ignored files, or None if this is not a git repository."""
    if not (ROOT / ".git").exists():
        return None
    try:
        r = subprocess.run(["git", "ls-files", "-co", "--exclude-standard", "-z"], cwd=ROOT, capture_output=True, check=True)
    except Exception:
        return None
    return [x for x in r.stdout.decode(errors="replace").split("\0") if x]


def git_head():
    if not (ROOT / ".git").exists():
        return None
    try:
        r = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, capture_output=True, text=True, check=True)
        return r.stdout.strip()
    except Exception:
        return None


def git_stat(base):
    if not base:
        return ""
    try:
        r = subprocess.run(["git", "diff", "--stat", base], cwd=ROOT, capture_output=True, text=True, check=True)
        return r.stdout.strip()
    except Exception:
        return ""


# ---------- snapshots ----------
def sha(path):
    return hashlib.sha1(Path(path).read_bytes()).hexdigest()


def snapshot():
    """Hash of every relevant file. Uses git's file list (respects .gitignore) when available."""
    ignore = cfg().get("ignore_globs", [])
    files = git_files()
    if files is None:
        files = []
        for dirpath, dirnames, filenames in os.walk(ROOT):
            dirnames[:] = [d for d in dirnames if d not in SNAPSHOT_SKIP_DIRS]
            for f in filenames:
                files.append((Path(dirpath) / f).relative_to(ROOT).as_posix())
    out = {}
    for r in files:
        full = ROOT / r
        if set(Path(r).parts) & SNAPSHOT_SKIP_DIRS or matches(r, ignore):
            continue
        if not full.is_file() or full.is_symlink():
            continue
        out[r] = sha(full)
    return out


def diff(base, now_):
    added = sorted(k for k in now_ if k not in base)
    deleted = sorted(k for k in base if k not in now_)
    modified = sorted(k for k in now_ if k in base and now_[k] != base[k])
    return added, modified, deleted


# ---------- spec and slice ----------
def norm_id(s):
    m = REQ_TOKEN.search(s)
    return "REQ-%03d" % int(m.group(1))


def parse_spec():
    """Return (reqs, errors). reqs maps REQ-NNN -> {method, kind, text}."""
    path = ROOT / cfg()["spec_path"]
    if not path.exists():
        return {}, ["spec file not found: %s" % cfg()["spec_path"]]
    reqs, errors = {}, []
    for n, line in enumerate(path.read_text().splitlines(), 1):
        m = REQ_LINE.match(line)
        if not m:
            if re.match(r"^\s*[-*]\s*\**REQ[-_]", line, re.I):
                errors.append("line %d: malformed requirement line (expected '- REQ-001 [method] The system shall ...')" % n)
            continue
        rid, method, kind, text = norm_id(m.group(1)), m.group(2).lower(), (m.group(3) or "new").lower(), m.group(4)
        if method not in METHODS:
            errors.append("line %d: %s has unknown verification method '%s'" % (n, rid, method))
        if kind not in KINDS:
            errors.append("line %d: %s has unknown kind '%s' (use new or baseline)" % (n, rid, kind))
        if kind == "baseline" and method != "test":
            errors.append("line %d: %s is baseline but its method is not test" % (n, rid))
        if rid in reqs:
            errors.append("line %d: duplicate id %s" % (n, rid))
        if method != "withdrawn" and not re.search(r"\bshall\b", text, re.I):
            errors.append("line %d: %s does not contain 'shall'" % (n, rid))
        reqs[rid] = {"method": method, "kind": kind, "text": text}
    if not reqs:
        errors.append("no requirement lines found")
    return reqs, errors


def slice_file(name):
    return ROOT / "specs" / "slices" / (name + ".json")


def load_slice(name, spec):
    """Return (meta or None, errors). meta: reqs, allowed_paths, amend_tests, supersedes."""
    p = slice_file(name)
    if not p.exists():
        return None, []
    try:
        m = json.loads(p.read_text())
    except ValueError as e:
        return None, ["slice file %s is not valid JSON: %s" % (p.name, e)]
    errs = []
    meta = {}
    for k in ("reqs", "allowed_paths", "amend_tests", "supersedes"):
        v = m.get(k, [])
        if not isinstance(v, list) or not all(isinstance(x, str) for x in v):
            errs.append("slice file: '%s' must be a list of strings" % k)
            v = []
        meta[k] = v
    try:
        meta["reqs"] = sorted(norm_id(x) for x in meta["reqs"])
        meta["supersedes"] = sorted(norm_id(x) for x in meta["supersedes"])
    except (AttributeError, ValueError):
        errs.append("slice file: bad requirement id")
        return None, errs
    for r in meta["reqs"]:
        if r not in spec or spec[r]["method"] == "withdrawn":
            errs.append("slice file: %s is unknown or withdrawn" % r)
    for r in meta["supersedes"]:
        if r not in spec or spec[r]["method"] != "withdrawn":
            errs.append("slice file: superseded %s must exist in the spec marked [withdrawn]" % r)
    for g in meta["allowed_paths"]:
        if g.startswith("/") or ".." in g.split("/"):
            errs.append("slice file: allowed path '%s' must be a relative glob inside the project" % g)
    return meta, errs


def architecture_files():
    """Design documents (architecture.md, ADRs) under docs/ that match architecture_paths."""
    pats = cfg().get("architecture_paths", [])
    d = ROOT / "docs"
    out = []
    if d.is_dir():
        for f in sorted(d.rglob("*")):
            if f.is_file() and matches(f.relative_to(ROOT).as_posix(), pats):
                out.append(f.relative_to(ROOT).as_posix())
    return out


def spec_hash(slice_name):
    """Hash of the spec, the slice file and the design documents. Reviewed and approved together."""
    h = hashlib.sha1((ROOT / cfg()["spec_path"]).read_bytes())
    sf = slice_file(slice_name)
    if sf.exists():
        h.update(sf.read_bytes())
    for r in architecture_files():
        h.update(r.encode())
        h.update((ROOT / r).read_bytes())
    return h.hexdigest()


def tokens_in(text):
    return {"REQ-%03d" % int(n) for n in REQ_TOKEN.findall(text)}


# ---------- tests ----------
def parse_junit(p):
    out = []
    p = Path(p)
    if not p.exists():
        return out
    try:
        tree = ET.parse(p)
    except ET.ParseError:
        return out
    for tc in tree.iter("testcase"):
        st = "passed"
        for ch in tc:
            if ch.tag == "failure":
                st = "failed"
            elif ch.tag == "error":
                st = "error"
            elif ch.tag == "skipped":
                st = "skipped"
        out.append({"id": "%s::%s" % (tc.get("classname", ""), tc.get("name", "")), "status": st})
    return out


def run_tests(tag):
    junit = RUNS / ("%s.xml" % tag)
    RUNS.mkdir(parents=True, exist_ok=True)
    if junit.exists():
        junit.unlink()
    c = cfg()
    cmd = [a.format(junit=str(junit)) for a in c["test_command"]]
    # Stale bytecode (same size, same-second mtime) can hide an edit, which would make a verdict wrong.
    for d in (c.get("src_dir", "src"), c.get("tests_dir", "tests")):
        base = ROOT / d
        if base.is_dir():
            for pc in list(base.rglob("__pycache__")):
                shutil.rmtree(pc, ignore_errors=True)
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1")
    try:
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=c.get("test_timeout_s", 300), env=env)
    except subprocess.TimeoutExpired:
        return 124, [], "test command timed out"
    except FileNotFoundError as e:
        return 127, [], str(e)
    return r.returncode, parse_junit(junit), (r.stdout + r.stderr)[-1500:]


def req_results(reqs, spec, cases):
    res = {}
    for r in reqs:
        mapped = [c for c in cases if r in tokens_in(c["id"])]
        res[r] = {
            "method": spec[r]["method"],
            "kind": spec[r].get("kind", "new"),
            "tests": len(mapped),
            "passed": sum(c["status"] == "passed" for c in mapped),
            "not_passing": [c["id"] for c in mapped if c["status"] != "passed"],
        }
    return res


def known_failures():
    d = load_json(KNOWN_FAILURES, {})
    return set(d.get("ids", []))


def suite_problems(rc, cases, tail=""):
    """Problems with a whole-suite run, ignoring failures the person accepted as pre-existing."""
    known = known_failures()
    bad = sorted(c["id"] for c in cases if c["status"] in ("failed", "error") and c["id"] not in known)
    if bad:
        return ["unexpected failing tests (not in known_failures.json): " + ", ".join(bad[:10]) + (" ..." if len(bad) > 10 else "")]
    if rc != 0 and not any(c["status"] in ("failed", "error") for c in cases):
        return ["test command exit code %d with no failing test cases (collection or environment problem). Tail:\n%s" % (rc, tail)]
    return []


def now():
    return time.time()


def stamp(t=None):
    return time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(t or time.time()))
