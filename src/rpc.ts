import type { Hex, Outcome } from "./types.js";
let nextId = 0;
export class RpcFailure extends Error {
  constructor(readonly kind: Outcome, message: string, readonly code?: number) {
    super(message); this.name = "RpcFailure";
  }
}
export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new RpcFailure("invalid-response", "Expected JSON object");
  return value as Record<string, unknown>;
}
export function quantity(value: unknown): Hex {
  if (typeof value !== "string" || !/^0x(?:0|[1-9a-fA-F][0-9a-fA-F]*)$/.test(value)) {
    throw new RpcFailure("invalid-response", "Invalid canonical Ethereum hex quantity");
  }
  return value.toLowerCase() as Hex;
}
export function hash(value: unknown): Hex {
  if (typeof value !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(value))
    throw new RpcFailure("invalid-response", "Invalid block hash");
  return value.toLowerCase() as Hex;
}
export function assertLoopback(url: string) {
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" || parsed.hostname !== "127.0.0.1" ||
      !parsed.port || parsed.username || parsed.password || parsed.pathname !== "/" || parsed.search || parsed.hash)
    throw new Error("Only explicit loopback HTTP RPC endpoints are supported");
}
export async function rpc(url: string, method: string, params: readonly unknown[] = [], timeoutMs = 1000): Promise<unknown> {
  assertLoopback(url);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 60_000) throw new Error("Invalid request timeout");
  const id = ++nextId;
  try {
    const res = await fetch(url, { method: "POST", headers: {"content-type":"application/json"},
      body: JSON.stringify({jsonrpc:"2.0",id,method,params}), signal:AbortSignal.timeout(timeoutMs),redirect:"error" });
    if (!res.ok) { await res.body?.cancel(); throw new RpcFailure("http-error", `HTTP ${res.status}`); }
    let payload: unknown;
    try { payload = await res.json(); } catch(e) {
      if(e instanceof Error && ["TimeoutError","AbortError"].includes(e.name)) throw e;
      throw new RpcFailure("invalid-response", "Response was not valid JSON");
    }
    const obj=record(payload);
    if (obj.jsonrpc !== "2.0" || obj.id !== id) throw new RpcFailure("invalid-response","JSON-RPC version or ID mismatch");
    const hasResult=Object.hasOwn(obj,"result"), hasError=Object.hasOwn(obj,"error");
    if (hasResult === hasError) throw new RpcFailure("invalid-response","Expected exactly one of result or error");
    if (hasError) {
      const err=record(obj.error);
      if(typeof err.code!=="number"||!Number.isInteger(err.code)||typeof err.message!=="string")
        throw new RpcFailure("invalid-response","Malformed JSON-RPC error");
      throw new RpcFailure("rpc-error",`JSON-RPC error ${err.code}`,err.code);
    }
    return obj.result;
  } catch(e) {
    if(e instanceof RpcFailure) throw e;
    if(e instanceof Error && ["AbortError","TimeoutError"].includes(e.name)) throw new RpcFailure("timeout","Request timed out");
    throw new RpcFailure("transport-error","Loopback request failed");
  }
}
