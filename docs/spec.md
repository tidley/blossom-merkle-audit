# Protocol Sketch (Draft)

## Roles
- **Owner**: holds original data and retains only Merkle root + metadata.
- **Blossom server**: stores blob, responds to challenge with data + Merkle path.
- **Verifier / payer**: validates challenge response before releasing payment.

## Data model
- `blob`: raw bytes
- `leaf_size`: fixed bytes per leaf (e.g. 1024)
- `leaf_hash_i = H(0x00 || leaf_i)`
- `inner_hash = H(0x01 || left || right)`
- `root = Merkle(leaf_hashes)`

## Commitments owner keeps
- `root`
- `leaf_size`
- `leaf_count`
- `hash_alg`
- optional `blob_id` from Blossom

## Challenge flow
1. Owner/verifier selects random leaf index `n` (optionally random bit offset later).
2. Server returns:
   - `leaf_n` bytes
   - authentication path siblings from leaf to root
   - direction bits (left/right)
3. Verifier recomputes root and checks equality.
4. If valid, mark challenge pass and allow payment tranche.

## Notes
- Bit-level challenge can be represented as `(leaf_index, bit_offset)` where proof remains leaf-level inclusion + bit extraction from leaf bytes.
- For stronger guarantees, run repeated random challenges over time.
