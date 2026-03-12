# Why ContextVM first in Blossom Merkle Audit

## Top 3 reasons

1. **Deterministic payout decisions**
   - Problem solved: ad-hoc app logic deciding release/hold inconsistently.
   - ContextVM value: same inputs always produce same payout decision (`RELEASE`, `HOLD`, `FREEZE`).

2. **Replayable dispute resolution**
   - Problem solved: hard to prove why a payment was blocked/released after the fact.
   - ContextVM value: policy + transcript can be replayed to reproduce the exact result.

3. **Policy portability across implementations**
   - Problem solved: different clients/servers diverge in edge-case handling.
   - ContextVM value: shared policy module keeps challenge SLA/failure rules aligned.

## Concrete use cases

1. **Challenge SLA gate**
   - If proof arrives after TTL, hold payment even if cryptographically valid.

2. **Failure escalation**
   - Repeated invalid/missed proofs trigger freeze after threshold.

3. **Tranche release**
   - Valid proof within SLA releases only current tranche, not full escrow.

## Implemented starter policy in this repo

`src/contextvm.ts` introduces a policy evaluator:
- input: challenge timestamps + proof + payout amount
- output: `RELEASE` / `HOLD` / `FREEZE` + reason + next state

Tests:
- `test/contextvm.test.ts`
  - valid proof => release
  - repeated invalid proofs => freeze
  - SLA miss => hold
