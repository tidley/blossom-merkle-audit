import { buildMerkleTree, generateProof, verifyProof } from "../src/index";

const data = new TextEncoder().encode("smoke");
const tree = buildMerkleTree(data, 2);
const proof = generateProof(tree, 0);

if (!verifyProof(proof, tree.root)) {
  throw new Error("smoke verify failed");
}

console.log("ok");
