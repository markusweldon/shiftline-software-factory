#!/usr/bin/env python3
"""Install the pipeline into an existing project without overwriting anything it already has.

Usage: python3 install.py /path/to/project [--dry-run]

- Copies agents, skills, hooks and pipeline files. Existing files are left alone and reported.
- Merges .claude/settings.json (env, permissions, hooks) instead of replacing it. A .bak copy is written.
- Appends the pipeline rules to CLAUDE.md between markers (idempotent).
- Appends missing lines to .gitignore.
- Copies docs/REFERENCE.md (text only, no images) as pipeline/README.md so the project's own README stays untouched.
Run it twice safely.
"""
import json
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
START, END = "<!-- agentic-pipeline:start -->", "<!-- agentic-pipeline:end -->"
SKIP_PARTS = {"__pycache__", "runs", ".pytest_cache"}
SKIP_FILES = {"state.json", "decisions.log", "known_failures.json", "review_packet.md", "human_feedback.md"}
COPY_ROOTS = [".claude/agents", ".claude/skills", ".claude/hooks", "pipeline", "specs/spec-template.md", "docs/architecture-template.md"]
GITIGNORE = ["__pycache__/", ".pytest_cache/", "pipeline/runs/"]


def plan_files():
    out = []
    for root in COPY_ROOTS:
        p = HERE / root
        files = [p] if p.is_file() else [f for f in p.rglob("*") if f.is_file()]
        for f in files:
            r = f.relative_to(HERE)
            if SKIP_PARTS & set(r.parts) or f.name in SKIP_FILES or f.suffix == ".pyc":
                continue
            out.append(r)
    return out


def merge_settings(target, ours, dry):
    cur = json.loads(target.read_text()) if target.exists() else {}
    for k, v in ours.get("env", {}).items():
        cur.setdefault("env", {}).setdefault(k, v)
    for kind in ("ask", "deny", "allow"):
        have = cur.setdefault("permissions", {}).setdefault(kind, []) if ours.get("permissions", {}).get(kind) else None
        for rule in ours.get("permissions", {}).get(kind, []):
            if rule not in have:
                have.append(rule)
    for event, entries in ours.get("hooks", {}).items():
        have = cur.setdefault("hooks", {}).setdefault(event, [])
        sig = lambda e: (e.get("matcher"), json.dumps(e.get("hooks"), sort_keys=True))  # noqa: E731
        for e in entries:
            if sig(e) not in [sig(x) for x in have]:
                have.append(e)
    text = json.dumps(cur, indent=2) + "\n"
    if target.exists() and target.read_text() == text:
        return "unchanged"
    if not dry:
        target.parent.mkdir(parents=True, exist_ok=True)
        if target.exists():
            shutil.copy2(target, target.with_name(target.name + ".bak"))
        target.write_text(text)
    return "merged"


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    dry = "--dry-run" in sys.argv
    if len(args) != 1:
        sys.exit(__doc__)
    tgt = Path(args[0]).resolve()
    if not tgt.is_dir():
        sys.exit("target is not a directory: %s" % tgt)
    if tgt == HERE:
        sys.exit("target is the scaffold itself")
    copied, kept = [], []
    for r in plan_files():
        dst = tgt / r
        if dst.exists():
            (kept if dst.read_bytes() != (HERE / r).read_bytes() else []).append(str(r))
            continue
        copied.append(str(r))
        if not dry:
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(HERE / r, dst)
    for d in ("pipeline/reports", "specs/slices", "docs"):
        if not dry:
            (tgt / d).mkdir(parents=True, exist_ok=True)
    if not (tgt / "pipeline/README.md").exists() and not dry:
        shutil.copy2(HERE / "docs/REFERENCE.md", tgt / "pipeline/README.md")
    res = merge_settings(tgt / ".claude/settings.json", json.loads((HERE / ".claude/settings.json").read_text()), dry)
    claude = tgt / "CLAUDE.md"
    body = (HERE / "CLAUDE.md").read_text().split("\n", 1)[1].strip()
    existing = claude.read_text() if claude.exists() else ""
    if START in existing:
        cm = "unchanged"
    else:
        cm = "appended"
        if not dry:
            claude.write_text(existing.rstrip() + ("\n\n" if existing.strip() else "") + START + "\n## Agent pipeline rules\n\n" + body + "\n" + END + "\n")
    gi = tgt / ".gitignore"
    have = gi.read_text().splitlines() if gi.exists() else []
    add = [x for x in GITIGNORE if x not in have]
    if add and not dry:
        gi.write_text("\n".join(have + add) + "\n")
    print("%s%s" % ("[dry run] " if dry else "", tgt))
    print("  copied %d files, left %d differing existing files alone" % (len(copied), len(kept)))
    for k in kept:
        print("    kept existing: %s" % k)
    print("  .claude/settings.json: %s (backup written as settings.json.bak when changed)" % res)
    print("  CLAUDE.md: %s" % cm)
    print("  .gitignore: added %s" % (", ".join(add) or "nothing"))
    print("\nNext steps:")
    print("  1. Edit pipeline/config.json: test_command, tests_dir, src_dir. Set require_baseline to true for existing code.")
    print("  2. Edit pipeline/roles.json write globs to match your layout (source, tests, build files).")
    print("  3. Run: python3 pipeline/selftest/run.py")
    print("  4. Commit, then run /baseline <area> in Claude Code before the first change.")


if __name__ == "__main__":
    main()
