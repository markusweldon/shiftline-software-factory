# <Project name> specification

## Purpose
One paragraph: who it is for and the problem it solves.

## Assumptions
- A1: ...

## Out of scope
- ...

## Requirements
Format: `- REQ-nnn [method] The system shall ...` or `- REQ-nnn [test, baseline] ...`
Methods: test, inspection, analysis, demonstration, withdrawn.
Kinds: new (default) or baseline. A baseline requirement describes behavior the existing code already has
and a person has confirmed as intended; its test must pass against the current code. A new requirement's test
must fail until the implementation exists.
Never reuse an id. Keep withdrawn lines.

- REQ-001 [test] When <trigger>, the system shall <observable response>.

## Known quirks (not requirements)
Existing behavior a person classified as accidental or buggy. State whether it must be preserved for compatibility.
- Q1: ...

## Decisions and rationale
- D1: <decision>. Because <reason>. Alternatives rejected: ...

## Open questions
- Q1: ...

---

## Slice file: specs/slices/<name>.json

```json
{
  "reqs": ["REQ-001", "REQ-002"],
  "allowed_paths": ["src/billing/invoice.py", "migrations/0007_*.sql"],
  "amend_tests": ["tests/test_invoice_totals.py"],
  "supersedes": ["REQ-014"]
}
```

- `reqs`: ids in this slice. Omit to use every non-withdrawn requirement.
- `allowed_paths`: extra globs the implementer may write for this slice, on top of roles.json. Keep them narrow.
- `amend_tests`: existing locked test files the test author may modify because behavior intentionally changes.
- `supersedes`: withdrawn requirement ids this slice replaces. Each must be marked `[withdrawn]` in the spec.

The spec and slice file are hashed together. Changing either after the critic reviewed it blocks approval, and both are write-locked once approved.
