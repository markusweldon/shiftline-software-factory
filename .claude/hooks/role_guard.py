#!/usr/bin/env python3
"""PreToolUse guard for Edit|Write|NotebookEdit. Exit 2 blocks the call. Fails closed on any error.

The role comes from the hook input's agent_type (the subagent name). No agent_type means the main session.
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "pipeline" / "scripts"))
from common import cfg, effective_write, load_state, matches, rel, roles  # noqa: E402


def deny(msg):
    print("role_guard: " + msg, file=sys.stderr)
    sys.exit(2)


def main():
    try:
        data = json.load(sys.stdin)
        ti = data.get("tool_input") or {}
        path = ti.get("file_path") or ti.get("notebook_path")
        if not path:
            deny("no file path in tool input")
        r = rel(path)
        if r is None:
            deny("path is outside the project: %s" % path)
        agent = data.get("agent_type") or "main"
        rl = roles()
        if matches(r, rl["protected"]):
            deny("%s is protected (role %s)" % (r, agent))
        spec = rl["agents"].get(agent)
        if spec is None:
            deny("unknown role '%s' may not write files (path %s)" % (agent, r))
        st = load_state()
        if not matches(r, effective_write(agent, st)):
            deny("role '%s' may not write %s. Allowed: %s" % (agent, r, ", ".join(effective_write(agent, st))))
        if st:
            stages = st["stages"]
            active = stages["spec_approval"]["status"] == "approved" and stages["final_approval"]["status"] != "approved"
            if active and matches(r, ["specs/**"] + cfg().get("architecture_paths", [])):
                deny("the spec, slice file and design documents are approved and locked for the active slice. Ask the person to reject spec_approval to reopen them")
            if agent == "test-author" and r in st.get("locked_tests", {}) and not matches(r, st.get("slice_meta", {}).get("amend_tests", [])):
                deny("%s is a locked existing test and is not listed in this slice's amend_tests" % r)
        if agent != "main":
            stage = spec["stage"]
            if not st or stage not in st["stages"]:
                deny("stage '%s' is not part of this pipeline run" % stage)
            if st["stages"][stage]["status"] != "running":
                deny("stage '%s' is not running, so role '%s' may not write" % (stage, agent))
    except SystemExit:
        raise
    except Exception as e:  # fail closed
        deny("internal error, blocking: %r" % (e,))
    sys.exit(0)


main()
