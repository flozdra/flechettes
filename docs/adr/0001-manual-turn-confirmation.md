# ADR 0001 — Turn confirmation is always an explicit player action

**Status:** Accepted (rationale updated by ADR 0002)

## Decision

`recordThrowCommand` and `confirmTurnCommand` are strictly separate commands. No command calls another. Turn confirmation always requires an explicit player action, regardless of how many throws have been recorded in the current turn.

## Context

In most dart scoring apps, the turn advances automatically after the 3rd dart. The natural alternative here would be to have `recordThrowCommand` call `confirmTurnCommand` internally when `throwIndex === 3`.

## Consequences

**Original rationale (superseded):**

The original justification was that auto-confirming on the 3rd throw created an irresolvable ambiguity in `undoCommand`. This no longer holds: ADR 0002 replaced the mutable Turn/DartThrow model with an event log where Undo = delete last event. If a command appended both `ThrowRecorded` and `TurnConfirmed`, two sequential Undos would cleanly separate them — no ambiguity.

**Current rationale:**

Manual confirmation is kept for UX reasons, not Undo reasons:

- A player may confirm with 0 throws (a **Pass**) — auto-confirm on the 3rd dart would make passes impossible.
- `confirmTurnCommand` remains single-responsibility: append `TurnConfirmed`, then check `isFinished`.
- A UI-layer auto-confirm timer (a progress bar that fires `confirmTurnCommand` after N seconds when `canRecordThrow` is false) remains possible without any change to commands or engines.
