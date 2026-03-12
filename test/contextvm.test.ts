import assert from "node:assert/strict";
import {
  buildMerkleTree,
  evaluateAuditPolicy,
  generateProof,
  initialAuditState,
} from "../src/index";

const enc = new TextEncoder();

{
  const tree = buildMerkleTree(enc.encode("hello contextvm"), 4);
  const proof = generateProof(tree, 0);
  const d = evaluateAuditPolicy(initialAuditState, {
    nowTs: 200,
    challengedAtTs: 195,
    ttlSec: 10,
    payoutAmount: 100,
    proof,
    expectedRoot: tree.root,
    leafSize: tree.leafSize,
    leafCount: tree.leafCount,
  });
  assert.equal(d.action, "RELEASE");
  assert.equal(d.next.payoutReleased, 100);
}

{
  const tree = buildMerkleTree(enc.encode("hello contextvm"), 4);
  const proof = generateProof(tree, 0);
  const bad = { ...proof, leaf: proof.leaf.slice() };
  bad.leaf[0] ^= 0xff;

  let s = { ...initialAuditState };
  const d1 = evaluateAuditPolicy(s, {
    nowTs: 200,
    challengedAtTs: 195,
    ttlSec: 10,
    payoutAmount: 100,
    proof: bad,
    expectedRoot: tree.root,
    leafSize: tree.leafSize,
    leafCount: tree.leafCount,
  });
  assert.equal(d1.action, "HOLD");
  s = d1.next;

  const d2 = evaluateAuditPolicy(s, {
    nowTs: 220,
    challengedAtTs: 215,
    ttlSec: 10,
    payoutAmount: 100,
    proof: bad,
    expectedRoot: tree.root,
    leafSize: tree.leafSize,
    leafCount: tree.leafCount,
  });
  s = d2.next;

  const d3 = evaluateAuditPolicy(s, {
    nowTs: 240,
    challengedAtTs: 235,
    ttlSec: 10,
    payoutAmount: 100,
    proof: bad,
    expectedRoot: tree.root,
    leafSize: tree.leafSize,
    leafCount: tree.leafCount,
  });
  assert.equal(d3.action, "FREEZE");
  assert.equal(d3.next.frozen, true);
}

{
  const tree = buildMerkleTree(enc.encode("hello contextvm"), 4);
  const proof = generateProof(tree, 0);
  const d = evaluateAuditPolicy(initialAuditState, {
    nowTs: 300,
    challengedAtTs: 100,
    ttlSec: 20,
    payoutAmount: 50,
    proof,
    expectedRoot: tree.root,
    leafSize: tree.leafSize,
    leafCount: tree.leafCount,
  });
  assert.equal(d.action, "HOLD");
  assert.equal(d.reason, "sla-missed");
}

console.log("PASS contextvm.test");
