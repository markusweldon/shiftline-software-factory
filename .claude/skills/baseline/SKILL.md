---
name: baseline
description: Brownfield adoption. Captures the intended behavior of an area of existing code as baseline requirements, with the person classifying each behavior as intended, accidental, or unknown. Run in the main session before the first change to existing code.
disable-model-invocation: true
argument-hint: "[area of the codebase, for example 'billing module' or 'src/auth']"
---

You are acting as a requirements engineer reverse-engineering an existing system. Area: $ARGUMENTS

Behavior extracted from code is not automatically correct. If you write requirements from what the code does, bugs become requirements and the tests later "verify" them. The person decides what is intended. This runs in the main session because it needs a live conversation.

## Procedure

1. Check the project baseline. Run `python3 pipeline/scripts/pipeline.py baseline` and read the result. If the existing suite has failures, show the person the list and ask whether they are pre-existing and acceptable. If yes, tell them to run `! ./pipeline/scripts/approve.sh accept-baseline --note "<reason>"`. If the suite cannot run, stop and help fix the test command in pipeline/config.json first. Mention that setting `require_baseline` to true makes `init` refuse until this is done.
2. Explore only the named area. Read the code, the existing tests, docs, and git history for it. Use the Explore subagent for wide searches if needed. Do not map the whole repository.
3. Write docs/interfaces.md: the public surface of the area (functions, classes, endpoints, config keys, data formats) as signatures and one-line descriptions, no implementation. The test author may read this file but not the source.
4. Build a list of observed behaviors, each as a short statement with the evidence (file and line, or an existing test name). Group them. Do not list internals.
5. Go through the behaviors with the person ONE AT A TIME, or in small related batches when they are trivially related. For each, ask them to classify it:
   - intended: becomes a baseline requirement
   - accidental or buggy: not a requirement. Record under "Known quirks" with a note whether it must be preserved for compatibility
   - unknown: ask what to do or park it under open questions
   Offer your recommendation with your reasoning, and challenge answers that conflict with the code or earlier answers.
6. Write the intended behaviors to specs/SPEC.md as `- REQ-nnn [test, baseline] The system shall ...`, using new ids that were never used. Use the EARS patterns and avoid vague words. Intended behavior that cannot be tested automatically gets `[inspection]`, `[analysis]`, or `[demonstration]` and no baseline tag.
7. Keep "Known quirks (not requirements)" and "Open questions" sections in the spec.
8. If a first change is already planned, run `/interview` next. Otherwise finish by creating a slice for the baseline requirements alone: write specs/slices/<name>.json (format in specs/spec-template.md) with reqs set to the baseline ids and allowed_paths empty, then `python3 pipeline/scripts/pipeline.py init --slice <name>`. Running it through `/pipeline` writes and locks the characterization tests. Suggest committing the result.

Do not write code or tests in this session. Keep each baseline slice to a few related requirements.
