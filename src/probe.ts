import {performance} from "node:perf_hooks";
import {assertLoopback,hash,quantity,record,rpc,RpcFailure} from "./rpc.js";
import type {Anchor,Attempt,Endpoint,Selection} from "./types.js";

export function validateAnchor(a:Anchor) {
  quantity(a.chainId);quantity(a.blockNumber);hash(a.blockHash);
  if(!/^0x[0-9a-fA-F]{40}$/.test(a.address)) throw new Error("Invalid address");
  if(!/^(?:0|[1-9][0-9]*)$/.test(a.expectedBalanceWei)) throw new Error("Invalid reference balance");
}
/**
 * An oracle-assisted test, not a trustless RPC verifier.
 * Every endpoint must answer the same immutable block selector.
 */
export async function probe(endpoint:Endpoint,anchor:Anchor,timeoutMs=300):Promise<Attempt>{
  validateAnchor(anchor);assertLoopback(endpoint.url);
  const started=performance.now();
  let step="chain-id";
  let observedBalanceWei:string|undefined;
  const finish=(outcome:Attempt["outcome"],details:string):Attempt=>({
    endpoint:endpoint.id,outcome,step,elapsedMs:Number((performance.now()-started).toFixed(3)),details,
    ...(observedBalanceWei===undefined?{}:{observedBalanceWei})
  });
  try {
    const chain=quantity(await rpc(endpoint.url,"eth_chainId",[],timeoutMs));
    if(chain!==quantity(anchor.chainId)) return finish("wrong-chain","Endpoint chain ID differs from reference");
    step="head";
    const head=quantity(await rpc(endpoint.url,"eth_blockNumber",[],timeoutMs));
    if(BigInt(head)<BigInt(anchor.blockNumber)) return finish("behind-anchor","Endpoint head precedes anchor");
    step="canonical-block";
    const raw=await rpc(endpoint.url,"eth_getBlockByNumber",[anchor.blockNumber,false],timeoutMs);
    if(raw===null) return finish("anchor-mismatch","Anchor height not available");
    const block=record(raw);
    if(hash(block.hash)!==hash(anchor.blockHash)||quantity(block.number)!==quantity(anchor.blockNumber))
      return finish("anchor-mismatch","Block at reference height has a different identity");
    step="pinned-balance";
    const result=await rpc(endpoint.url,"eth_getBalance",[anchor.address,{blockHash:anchor.blockHash,requireCanonical:true}],timeoutMs);
    observedBalanceWei=BigInt(quantity(result)).toString();
    if(observedBalanceWei!==anchor.expectedBalanceWei)
      return finish("state-mismatch","Pinned result differs from the known reference balance");
    return finish("healthy","Endpoint returned the intended chain, canonical block and reference state");
  }catch(e){
    if(e instanceof RpcFailure){
      if(step==="pinned-balance" && e.kind==="rpc-error" && (e.code===-32601||e.code===-32602))
        return finish("unsupported-pin","Endpoint rejected the pinned query");
      return finish(e.kind,e.message);
    }
    throw e;
  }
}
/** Strict, ordered failover; never falls back to latest or changes the anchor. */
export async function selectEndpoint(endpoints:readonly Endpoint[],anchor:Anchor,timeoutMs=300):Promise<Selection>{
  validateAnchor(anchor);
  if(endpoints.length>20) throw new Error("Maximum 20 endpoints per experiment");
  if(!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>60_000)throw new Error("Invalid timeout");
  const ids=new Set<string>();
  for(const e of endpoints){if(!/^[a-z][a-z0-9_-]{0,63}$/.test(e.id)||ids.has(e.id))throw new Error("Invalid or duplicate endpoint id");ids.add(e.id);assertLoopback(e.url);}
  const attempts:Attempt[]=[];
  for(const endpoint of endpoints){
    const result=await probe(endpoint,anchor,timeoutMs);
    attempts.push(result);
    if(result.outcome==="healthy")return {selected:endpoint.id,attempts};
  }
  return {selected:null,attempts};
}
