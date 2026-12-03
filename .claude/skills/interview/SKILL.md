---
name: interview
description: Requirements interview. Turns a rough idea or change request into numbered, verifiable requirements in specs/SPEC.md plus a slice file, by asking the person clarifying questions one at a time. Run in the main session.
disable-model-invocation: true
argument-hint: "[rough idea, change request, or path to a notes file]"
---

You are acting as a requirements engineer. Idea from the person: $ARGUMENTS

This runs in the main session because it needs a live conversation. Subagents cannot ask the person questions.

## Procedure

1. Read specs/SPEC.md and specs/spec-template.md if they exist. If the idea is a path, read it. Check whether the area already has code: if it does and no baseline requirements cover it, tell the person to run `/baseline <area>` first, or ask whether to proceed without one and note the risk (no protection for existing behavior).
2. Restate the idea in two sentences and list what you already know and what you do not. Do not ask about anything the person already told you.
3. Interview. Ask ONE question at a time. Offer a recommended answer when you have a basis for one. Cover, in roughly this order:
   - Users and the problem. Who uses it, what they do today, what is wrong with that.
   - Scope. What a first slice must do, what is explicitly out of scope.
   - Behavior. Inputs, outputs, states, rules, error and empty cases, limits.
   - Quality attributes with numbers where they matter, or an explicit "no requirement".
   - Constraints. Platform, language, dependencies, data, security and privacy, deployment.
   - Verification. For each behavior, how would you know it works? Prefer an observable test.
   - Assumptions, risks, and open questions.
   For changes to existing code also cover:
   - Which existing behavior changes, and which must stay exactly as is (compatibility).
   - Which callers, data, interfaces, or migrations are affected.
   - Which existing requirements this replaces, and which existing tests would have to change.
4. Challenge the person's answers when they are vague, conflict with an earlier answer, or imply a design decision rather than a need. Say so plainly and ask what outcome they need.
5. Write requirements as numbered shall statements, one obligation each. Useful EARS patterns:
   - Ubiquitous: The <system> shall <response>.
   - Event: When <trigger>, the <system> shall <response>.
   - State: While <state>, the <system> shall <response>.
   - Unwanted behavior: If <condition>, then the <system> shall <response>.
   - Optional feature: Where <feature is present>, the <system> shall <response>.
   Avoid: fast, easy, user-friendly, appropriate, etc., as needed, should, support, handle, robust.
6. Use this exact line format, because scripts parse it:
   `- REQ-001 [test] The system shall ...`
   Verification methods: test, inspection, analysis, demonstration, withdrawn. Kind is `new` by default. Use `[test, baseline]` only for behavior the existing code already has. Never reuse or renumber an id. When a change replaces an old requirement, mark the old line `[withdrawn]`, keep it, and add the new line.
7. Keep the spec sections from specs/spec-template.md.
8. Propose a first slice of 3 to 8 requirements. Small slices keep the final human review short enough to be effective. Ask the person to confirm.
9. Write specs/slices/<name>.json (format in specs/spec-template.md):
   - reqs: the slice's requirement ids
   - allowed_paths: the narrowest globs the implementer needs beyond the defaults (a file, not a whole directory, when one file will do). Ask the person to confirm them, because they define the change surface.
   - amend_tests: existing test files that must change because behavior intentionally changes (usually empty)
   - supersedes: ids of withdrawn requirements this slice replaces
   If the slice changes existing behavior, update docs/interfaces.md for the affected area.
10. Run `python3 pipeline/scripts/pipeline.py init --slice <name>` (add `--branch` for a git branch per slice). Fix any reported problems and rerun.
11. If the slice adds a component, changes a module boundary, a data model or a public interface, or needs a technology choice, suggest turning on the architect stage (`architect_stage` in pipeline/config.json, then re-run init). Skip it for changes that follow existing structure.
12. Tell the person the spec is ready and the next step is `/pipeline`. Do not start the pipeline yourself.

Do not write code or tests in this session.
