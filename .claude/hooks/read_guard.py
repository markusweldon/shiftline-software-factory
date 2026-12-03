#!/usr/bin/env python3
"""PreToolUse guard for Read|Grep|Glob. Keeps the test author away from implementation code.

Only the test-author role is restricted. Paths matching test_author_read_deny in pipeline/config.json are blocked
unless they also match test_author_read_allow (interface files, docs). Grep and Glob must name a path, so a
search cannot sweep the whole project. Shell reads (cat, grep via Bash) are not covered by this hook.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "pipeline" / "scripts"))
from common import cfg, matches, rel  # noqa: E402


def deny(msg):
    print("read_guard: " + msg, file=sys.stderr)
    sys.exit(2)


def main():
    try:
        data = json.load(sys.stdin)
        if (data.get("agent_type") or "main") != "test-author":
            sys.exit(0)
        c = cfg()
        deny_globs, allow_globs = c.get("test_author_read_deny", []), c.get("test_author_read_allow", [])
        ti = data.get("tool_input") or {}
        tool = data.get("tool_name", "")
        path = ti.get("file_path") or ti.get("path")
        if not path:
            if tool in ("Grep", "Glob"):
                deny("%s needs an explicit path so it cannot search implementation code" % tool)
            deny("no path in tool input")
        r = rel(path)
        if r is None:
            deny("path is outside the project: %s" % path)
        if r in ("", "."):
            deny("searching the project root is not allowed for the test author; name a directory such as tests/ or docs/")
        if tool in ("Grep", "Glob"):
            hit = matches(r, deny_globs) or matches(r.rstrip("/") + "/x", deny_globs)
        else:
            hit = matches(r, deny_globs)
        if hit and not matches(r, allow_globs):
            deny("the test author may not read implementation code (%s). Use the spec and docs/ interface files" % r)
    except SystemExit:
        raise
    except Exception as e:
        deny("internal error, blocking: %r" % (e,))
    sys.exit(0)


main()
