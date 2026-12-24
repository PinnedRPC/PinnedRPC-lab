/** All numerical chain values remain canonical hex quantities or decimal strings. */
export type Hex = `0x${string}`;
export type Outcome = "healthy" | "wrong-chain" | "behind-anchor" | "anchor-mismatch" |
  "unsupported-pin" | "state-mismatch" | "timeout" | "http-error" | "invalid-response" | "rpc-error" | "transport-error";
export interface Anchor {
  chainId: Hex;
  blockNumber: Hex;
  blockHash: Hex;
  address: Hex;
  expectedBalanceWei: string;
}
export interface Endpoint { id: string; url: string; }
export interface Attempt {
  endpoint: string;
  outcome: Outcome;
  step: string;
  elapsedMs: number;
  details: string;
  observedBalanceWei?: string;
}
export interface Selection { selected: string | null; attempts: Attempt[]; }
export type Scenario = "recover" | "unavailable" | "healthy";
export type Fault = "healthy" | "wrong-chain" | "behind-anchor" | "anchor-mismatch" |
  "unsupported-pin" | "latest-substitution" | "timeout" | "http-error" | "invalid-response" | "rpc-error";
export interface ScenarioReport {
  schemaVersion: "1.0";
  scenario: Scenario;
  environment: { clientVersion: string; chainId: Hex; timeoutMs: number };
  anchor: Anchor;
  latestBalanceWei: string;
  expectedOutcomes: Outcome[];
  expectedSelected: string | null;
  selection: Selection;
  passed: boolean;
}
