# Architecture

Describes the system as it will be after the current slice. Update in place. Decisions and their reasons live in docs/adr/.

## Overview
Two or three sentences: what the system is and the main structural idea.

## Components
| Component | Responsibility | Location | Depends on |
|---|---|---|---|
| <name> | <one responsibility> | <path or module> | <components> |

## Data
Main entities, where they are stored, and who owns writes to them.

## Interfaces
Public interfaces and formats other code or users depend on. Link to docs/interfaces.md when it exists.

## Constraints
Rules a reviewer can check against a diff.
- <component A> never imports from <component B>.
- All <kind of access> goes through <component>.

## Quality attributes
Numbers where the spec has them (latency, size, volume, availability), otherwise "none specified".

## Decisions
- ADR-0001: <title>
