# Project rules

This repository uses a staged agent pipeline. See README.md.

- Requirements live in specs/SPEC.md as `- REQ-001 [test] The system shall ...`. Ids are never reused.
- Tests carry the requirement id in the test name, for example `test_req_001_lowercases_input`.
- Only the implementer role writes source. Only the test-author role writes tests. Hooks enforce this.
- Existing tests are locked. Do not change one unless the slice file lists it under amend_tests.
- If docs/architecture.md and docs/adr/ exist, follow them. Deviate only through a dispute that the person resolves.
- Never edit .claude/, pipeline/scripts/, pipeline/state.json, pipeline/config.json, pipeline/roles.json or pipeline/known_failures.json.
- Never run pipeline/scripts/approve.sh. Approvals belong to the person.
- Pass and fail come from `python3 pipeline/scripts/pipeline.py`, not from an agent's opinion.
- Run `/baseline <area>` before changing existing code, `/interview <idea>` to create requirements and a slice, then `/pipeline`.
