import assert from "node:assert/strict";
import {
  buildMerkleTree,
  createChallenge,
  generateProof,
  toHex,
  verifyChallengeResponse,
  verifyProof,
} from "../src/index";

function bytes(s: string) {
  return new TextEncoder().encode(s);
}

{
  const blob = bytes("abcdefghijklmnopqrstuvwxyz0123456789");
  const tree = buildMerkleTree(blob, 8);
  assert.equal(tree.leafCount, 5);

  for (let i = 0; i < tree.leafCount; i++) {
    const proof = generateProof(tree, i);
    assert.equal(verifyProof(proof, tree.root), true, `proof should verify for leaf ${i}`);
  }
}

{
  const blob = bytes("tamper-check-data");
  const tree = buildMerkleTree(blob, 4);
  const proof = generateProof(tree, 1);

  const badLeaf = { ...proof, leaf: proof.leaf.slice() };
  badLeaf.leaf[0] ^= 0xff;
  assert.equal(verifyProof(badLeaf, tree.root), false);

  const badSibling = {
    ...proof,
    siblings: proof.siblings.map((s) => s.slice()),
  };
  badSibling.siblings[0][0] ^= 0xff;
  assert.equal(verifyProof(badSibling, tree.root), false);

  const badDirection = {
    ...proof,
    directions: [...proof.directions],
  };
  badDirection.directions[0] = badDirection.directions[0] === "L" ? "R" : "L";
  assert.equal(verifyProof(badDirection, tree.root), false);
}

{
  const blob = bytes("single-leaf");
  const tree = buildMerkleTree(blob, 999);
  assert.equal(tree.leafCount, 1);
  const proof = generateProof(tree, 0);
  assert.equal(proof.siblings.length, 0);
  assert.equal(verifyProof(proof, tree.root), true);
}

{
  const blob = bytes("odd leaf count example");
  const tree = buildMerkleTree(blob, 3); // 8 leaves with this string length, still fine; ensure path is stable
  const idx = createChallenge(tree.leafCount, () => 2);
  assert.equal(idx, 2);
  const proof = generateProof(tree, idx);
  assert.equal(
    verifyChallengeResponse({
      proof,
      expectedRoot: tree.root,
      leafSize: tree.leafSize,
      leafCount: tree.leafCount,
    }),
    true
  );
}

{
  const blob = bytes("length-check");
  const tree = buildMerkleTree(blob, 4);
  const proof = generateProof(tree, 0);
  const shortLeaf = { ...proof, leaf: proof.leaf.slice(0, 1) };
  assert.equal(
    verifyChallengeResponse({
      proof: shortLeaf,
      expectedRoot: tree.root,
      leafSize: tree.leafSize,
      leafCount: tree.leafCount,
    }),
    false
  );
}

console.log("PASS merkle.test", { root: toHex(buildMerkleTree(bytes("ok"), 2).root) });
