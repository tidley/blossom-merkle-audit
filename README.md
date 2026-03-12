# blossom-merkle-audit

Proof-of-retrievability prototype for Blossom blob servers using Merkle trees.

## Goal
A data owner uploads a blob + commitment metadata, keeps only the Merkle root, and can later challenge the server for proofs of inclusion for requested byte/bit positions before payment.

## MVP
1. Chunk blob into fixed-size leaves.
2. Build Merkle tree and root commitment.
3. Upload blob to Blossom server.
4. Challenge endpoint: request Merkle authentication path for leaf `n` (later extend to bit-level proofs).
5. Verify proof against stored root.
6. Payment is released only if proof verifies.

## Structure
- `docs/spec.md` protocol sketch
- `docs/persistent-agent-pattern.md` persistent project-agent setup (NIP-17)
- `src/` implementation
- `test/` verification tests
- `scripts/project-agent-nip17.mjs` long-running project DM agent

## Run demo

npm run simulate-rounds -- --modes valid,late,invalid,invalid,invalid --payout 100 --ttl 10