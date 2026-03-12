import { MerkleProof, verifyChallengeResponse } from "./index";

export type AuditState = {
  failures: number;
  passes: number;
  payoutReleased: number;
  payoutHeld: number;
  frozen: boolean;
};

export type AuditInput = {
  nowTs: number;
  challengedAtTs: number;
  ttlSec: number;
  payoutAmount: number;
  proof: MerkleProof;
  expectedRoot: Uint8Array;
  leafSize: number;
  leafCount: number;
};

export type AuditDecision = {
  action: "RELEASE" | "HOLD" | "FREEZE";
  reason: string;
  proofValid: boolean;
  withinSla: boolean;
  next: AuditState;
};

export type PolicyConfig = {
  freezeAfterFailures: number;
};

export const defaultPolicy: PolicyConfig = {
  freezeAfterFailures: 3,
};

export function evaluateAuditPolicy(
  state: AuditState,
  input: AuditInput,
  cfg: PolicyConfig = defaultPolicy
): AuditDecision {
  const withinSla = input.nowTs - input.challengedAtTs <= input.ttlSec;
  const proofValid = verifyChallengeResponse({
    proof: input.proof,
    expectedRoot: input.expectedRoot,
    leafSize: input.leafSize,
    leafCount: input.leafCount,
  });

  const next: AuditState = { ...state };

  if (state.frozen) {
    next.payoutHeld += input.payoutAmount;
    return {
      action: "HOLD",
      reason: "policy-frozen",
      proofValid,
      withinSla,
      next,
    };
  }

  if (proofValid && withinSla) {
    next.passes += 1;
    next.payoutReleased += input.payoutAmount;
    return {
      action: "RELEASE",
      reason: "proof-valid-within-sla",
      proofValid,
      withinSla,
      next,
    };
  }

  next.failures += 1;
  next.payoutHeld += input.payoutAmount;

  if (next.failures >= cfg.freezeAfterFailures) {
    next.frozen = true;
    return {
      action: "FREEZE",
      reason: "failure-threshold-reached",
      proofValid,
      withinSla,
      next,
    };
  }

  return {
    action: "HOLD",
    reason: proofValid ? "sla-missed" : "invalid-proof",
    proofValid,
    withinSla,
    next,
  };
}

export const initialAuditState: AuditState = {
  failures: 0,
  passes: 0,
  payoutReleased: 0,
  payoutHeld: 0,
  frozen: false,
};
