import {
  buildMerkleTree,
  evaluateAuditPolicy,
  generateProof,
  initialAuditState,
  type AuditState,
} from "../src/index";

type RoundMode = "valid" | "invalid" | "late";

type EventRecord = {
  round: number;
  mode: RoundMode;
  challengedAtTs: number;
  verifiedAtTs: number;
  ttlSec: number;
  payoutAmount: number;
  decision: string;
  reason: string;
  state: AuditState;
};

function parseModes(arg?: string): RoundMode[] {
  const src = (arg || "valid,late,invalid,invalid,invalid")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const out: RoundMode[] = [];
  for (const s of src) {
    if (s === "valid" || s === "invalid" || s === "late") out.push(s);
    else throw new Error(`Unknown mode: ${s}`);
  }
  return out;
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v));
}

function usage() {
  console.log(`simulate-rounds\n\nUsage:\n  npm run simulate-rounds -- --modes valid,late,invalid --payout 100 --ttl 10\n\nModes:\n  valid   valid proof within SLA\n  late    valid proof but outside SLA\n  invalid tampered proof\n`);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) {
    usage();
    return;
  }

  const getArg = (name: string, fallback?: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : fallback;
  };

  const modes = parseModes(getArg("--modes"));
  const payout = Number(getArg("--payout", "100"));
  const ttlSec = Number(getArg("--ttl", "10"));

  const data = new TextEncoder().encode("contextvm replay demo blob data");
  const tree = buildMerkleTree(data, 8);

  let state = clone(initialAuditState);
  const history: EventRecord[] = [];

  const startTs = 1_700_000_000;

  for (let i = 0; i < modes.length; i++) {
    const round = i + 1;
    const mode = modes[i];
    const challengedAtTs = startTs + i * 30;

    const proof = generateProof(tree, i % tree.leafCount);
    if (mode === "invalid") {
      proof.leaf = proof.leaf.slice();
      proof.leaf[0] ^= 0xff;
    }

    const verifiedAtTs =
      mode === "late"
        ? challengedAtTs + ttlSec + 5
        : challengedAtTs + Math.max(1, Math.floor(ttlSec / 2));

    const decision = evaluateAuditPolicy(state, {
      nowTs: verifiedAtTs,
      challengedAtTs,
      ttlSec,
      payoutAmount: payout,
      proof,
      expectedRoot: tree.root,
      leafSize: tree.leafSize,
      leafCount: tree.leafCount,
    });

    state = decision.next;

    history.push({
      round,
      mode,
      challengedAtTs,
      verifiedAtTs,
      ttlSec,
      payoutAmount: payout,
      decision: decision.action,
      reason: decision.reason,
      state: clone(state),
    });
  }

  console.log("\n=== Simulation result ===");
  for (const h of history) {
    console.log(
      `round ${h.round}: mode=${h.mode} -> ${h.decision} (${h.reason}) | state: passes=${h.state.passes} failures=${h.state.failures} released=${h.state.payoutReleased} held=${h.state.payoutHeld} frozen=${h.state.frozen}`
    );
  }

  console.log("\n=== Replay transcript (store this) ===");
  console.log(JSON.stringify({
    policy: { freezeAfterFailures: 3 },
    rootHex: Buffer.from(tree.root).toString("hex"),
    leafSize: tree.leafSize,
    leafCount: tree.leafCount,
    history,
  }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
