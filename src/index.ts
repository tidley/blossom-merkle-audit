import { createHash, randomInt } from "node:crypto";
export * from "./contextvm";

export type Direction = "L" | "R";

export type MerkleProof = {
  leaf: Uint8Array;
  index: number;
  siblings: Uint8Array[];
  directions: Direction[];
};

export type MerkleTree = {
  leafSize: number;
  leaves: Uint8Array[];
  levels: Uint8Array[][]; // levels[0] = leaf hashes, levels.at(-1)?.[0] = root
  root: Uint8Array;
  leafCount: number;
  hashAlg: "sha256";
};

const HASH_ALG = "sha256" as const;

function sha256(bytes: Uint8Array): Uint8Array {
  return new Uint8Array(createHash(HASH_ALG).update(bytes).digest());
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export function toHex(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("hex");
}

export function fromHex(hex: string): Uint8Array {
  return new Uint8Array(Buffer.from(hex, "hex"));
}

export function chunkBlob(blob: Uint8Array, leafSize: number): Uint8Array[] {
  if (!Number.isInteger(leafSize) || leafSize <= 0) throw new Error("leafSize must be a positive integer");
  if (blob.length === 0) return [new Uint8Array(0)];
  const out: Uint8Array[] = [];
  for (let i = 0; i < blob.length; i += leafSize) {
    out.push(blob.slice(i, i + leafSize));
  }
  return out;
}

export function hashLeaf(leaf: Uint8Array): Uint8Array {
  return sha256(concat(new Uint8Array([0x00]), leaf));
}

export function hashInner(left: Uint8Array, right: Uint8Array): Uint8Array {
  return sha256(concat(new Uint8Array([0x01]), left, right));
}

export function buildMerkleTreeFromLeaves(leaves: Uint8Array[], leafSize = 1024): MerkleTree {
  if (leaves.length === 0) throw new Error("at least one leaf is required");
  let level = leaves.map(hashLeaf);
  const levels: Uint8Array[][] = [level];

  while (level.length > 1) {
    const next: Uint8Array[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] ?? level[i]; // duplicate odd tail
      next.push(hashInner(left, right));
    }
    level = next;
    levels.push(level);
  }

  return {
    leafSize,
    leaves,
    levels,
    root: levels[levels.length - 1][0],
    leafCount: leaves.length,
    hashAlg: HASH_ALG,
  };
}

export function buildMerkleTree(blob: Uint8Array, leafSize = 1024): MerkleTree {
  const leaves = chunkBlob(blob, leafSize);
  return buildMerkleTreeFromLeaves(leaves, leafSize);
}

export function generateProof(tree: MerkleTree, index: number): MerkleProof {
  if (!Number.isInteger(index) || index < 0 || index >= tree.leafCount) {
    throw new Error("proof index out of range");
  }

  const siblings: Uint8Array[] = [];
  const directions: Direction[] = [];
  let idx = index;

  for (let levelIdx = 0; levelIdx < tree.levels.length - 1; levelIdx++) {
    const level = tree.levels[levelIdx];
    const isRightNode = idx % 2 === 1;
    const siblingIdx = isRightNode ? idx - 1 : idx + 1;
    const sibling = level[siblingIdx] ?? level[idx];

    siblings.push(sibling);
    directions.push(isRightNode ? "L" : "R");
    idx = Math.floor(idx / 2);
  }

  return {
    leaf: tree.leaves[index],
    index,
    siblings,
    directions,
  };
}

export function verifyProof(proof: MerkleProof, expectedRoot: Uint8Array): boolean {
  if (proof.siblings.length !== proof.directions.length) return false;
  if (!Number.isInteger(proof.index) || proof.index < 0) return false;

  let acc = hashLeaf(proof.leaf);
  for (let i = 0; i < proof.siblings.length; i++) {
    const sib = proof.siblings[i];
    const dir = proof.directions[i];
    if (dir === "R") acc = hashInner(acc, sib);
    else if (dir === "L") acc = hashInner(sib, acc);
    else return false;
  }

  return toHex(acc) === toHex(expectedRoot);
}

export function createChallenge(leafCount: number, rng: (maxExclusive: number) => number = (n) => randomInt(n)): number {
  if (!Number.isInteger(leafCount) || leafCount <= 0) throw new Error("leafCount must be > 0");
  const n = rng(leafCount);
  if (!Number.isInteger(n) || n < 0 || n >= leafCount) throw new Error("rng returned invalid challenge index");
  return n;
}

export function verifyChallengeResponse(args: {
  proof: MerkleProof;
  expectedRoot: Uint8Array;
  leafSize: number;
  leafCount: number;
}): boolean {
  const { proof, expectedRoot, leafSize, leafCount } = args;
  if (!Number.isInteger(leafSize) || leafSize <= 0) return false;
  if (!Number.isInteger(leafCount) || leafCount <= 0) return false;
  if (proof.index < 0 || proof.index >= leafCount) return false;

  const isLastLeaf = proof.index === leafCount - 1;
  if (!isLastLeaf && proof.leaf.length !== leafSize) return false;
  if (isLastLeaf && proof.leaf.length > leafSize) return false;

  return verifyProof(proof, expectedRoot);
}
