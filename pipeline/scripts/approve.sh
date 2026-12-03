#!/usr/bin/env bash
# Human gate wrapper. Usage:
#   ./pipeline/scripts/approve.sh approve spec_approval --note "reason"
#   ./pipeline/scripts/approve.sh reject  final_approval --note "what is wrong"
#   ./pipeline/scripts/approve.sh reset   implement --note "why"
# Run it yourself (in Claude Code, prefix with ! ). The agents are told never to run it,
# and settings.json puts it behind an 'ask' rule and denies the direct python route.
set -euo pipefail
cd "$(dirname "$0")/../.."
export PIPELINE_HUMAN_GATE=1
cmd="${1:?usage: approve.sh approve|reject|reset STAGE [--note TEXT]}"
shift
exec python3 pipeline/scripts/pipeline.py "$cmd" "$@"
