#!/usr/bin/env python3
"""PreToolUse guard for Agent|Task. A pipeline subagent may launch only while its stage is 'running'."""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "pipeline" / "scripts"))
from common import cfg, load_state, roles  # noqa: E402


def deny(msg):
    print("gate_guard: " + msg, file=sys.stderr)
    sys.exit(2)


def main():
    try:
        data = json.load(sys.stdin)
        ti = data.get("tool_input") or {}
        sub = ti.get("subagent_type") or ""
        agents = roles()["agents"]
        if sub in cfg().get("allowed_other_subagents", []):
            sys.exit(0)
        if sub not in agents or sub == "main":
            deny("subagent type '%s' is not a pipeline role or an allowed read-only helper" % sub)
        st = load_state()
        stage = agents[sub]["stage"]
        if not st:
            deny("no pipeline state. Run pipeline.py init first")
        if stage not in st["stages"]:
            deny("stage '%s' is not enabled in this pipeline run" % stage)
        if st["stages"][stage]["status"] != "running":
            deny("stage '%s' is not running. Run: python3 pipeline/scripts/pipeline.py start %s" % (stage, stage))
    except SystemExit:
        raise
    except Exception as e:
        deny("internal error, blocking: %r" % (e,))
    sys.exit(0)


main()
