---
marp: true
paginate: true
title: Blossom Merkle Audit
style: |
  :root {
    --brand: #7c3aed;
    --brand2: #06b6d4;
    --ink: #0f172a;
  }
  section {
    font-family: Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
    color: var(--ink);
    background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 45%, #ecfeff 100%);
  }
  h1, h2, h3 { color: #312e81; }
  strong { color: #4c1d95; }
  code { background: #e2e8f0; border-radius: 6px; padding: 0.08em 0.35em; }
  .pill {
    display:inline-block; padding: 4px 10px; border-radius:999px;
    background:#ddd6fe; color:#4c1d95; font-weight:700; font-size: 70%;
  }
  .good { color: #166534; font-weight: 700; }
  .warn { color: #9a3412; font-weight: 700; }
---

# Blossom Merkle Audit
### Verifiable storage proofs for Blossom servers

<span class="pill">Proof-of-Retrievability</span>
<span class="pill">Merkle Commitments</span>
<span class="pill">Pay-on-Valid-Proof</span>

---

## Why this exists

Storage acknowledgements are not enough.

You want to pay only when a server can **still prove** it retains your data.

- Full re-download checks are expensive
- Trust-only billing is weak
- We need cheap, repeatable cryptographic validation

---

## One-slide intuition

```text
Owner file ──chunk+hash──> Merkle root (keep this)
      │                          │
      └──────── upload blob ─────┘

Later:
Verifier asks: "prove leaf #n"
Server returns: leaf + auth path
Verifier recomputes root

match => pass => pay
mismatch => fail => no pay
```

---

## Actors

- **Owner**: uploads file, stores only root+metadata
- **Blossom server**: stores blob, responds to proof challenges
- **Verifier/Payer**: validates proof before releasing payment

---

## Data commitment model

Domain-separated hashing:

- Leaf: `H(0x00 || leaf)`
- Inner: `H(0x01 || left || right)`

Odd leaf policy:
- duplicate last hash at each level

This yields a single commitment: **Merkle root**.

---

## Visual: proof path

```text
                      Root
                     /    \
                 h01        h23
                /  \        /  \
             h0    h1    h2    h3
                    ^
                challenge n=1

Server sends:
- leaf1 bytes
- siblings [h0, h23]
- directions [L, R]
Verifier rebuilds upward -> Root
```

---

## Challenge → verification lifecycle

1. Pick random index `n`
2. Request proof for `n`
3. Server returns `(leaf, siblings, directions)`
4. Recompute root from proof
5. Compare with stored root
6. Gate payment based on result

---

## Payment gating logic

```text
if proof_valid && within_sla:
    release tranche
else:
    hold payment
    increment failure counter
```

<span class="good">Good:</span> objective and automatable.

---

## Current implementation (done)

In `src/index.ts`:

- `buildMerkleTree`
- `generateProof`
- `verifyProof`
- `createChallenge`
- `verifyChallengeResponse`

Tests in `test/merkle.test.ts` cover:
- success path
- tampering failures
- edge cases (single leaf, odd leaves, bounds)

---

## Security notes

- Random challenge quality matters
- Must lock serialization/hash policy exactly
- Timeouts and retry policy should be explicit
- Final-leaf length rules must be strict

<span class="warn">Failure mode to avoid:</span> policy ambiguity between parties.

---

## Why this pairs with Blossom

Blossom gives efficient blob storage.

Merkle audit adds:
- measurable retention guarantees
- cryptographic proof checks
- objective payment decisions

Together: storage + accountability.

---

## Where ContextVM helps

Perfect for deterministic policy execution:

- challenge schedule policy
- SLA windows
- payout/slash decisions
- dispute replay

Transport can vary; policy outcome stays consistent.

---

## Next milestones

1. CLI: `build-root`, `challenge`, `verify`
2. Wire format for proof payloads
3. Blossom adapter for proof retrieval
4. Repeated challenge campaigns
5. ContextVM policy module integration

---

# Takeaway

**Blossom Merkle Audit converts storage trust into cryptographic, auditable payment conditions.**
