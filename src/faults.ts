import {createServer,type ServerResponse} from "node:http";
import {assertLoopback,record,rpc,RpcFailure} from "./rpc.js";
import type {Anchor,Fault} from "./types.js";
const ALLOWED=new Set(["eth_chainId","eth_blockNumber","eth_getBlockByNumber","eth_getBalance"]);
const json=(res:ServerResponse,obj:unknown)=>{
  if(!res.destroyed){res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify(obj));}
};
/** Private, read-only loopback fault fixture. Never proxy arbitrary methods. */
export async function startFaultEndpoint(upstream:string,fault:Fault,anchor:Anchor,timeoutMs:number){
  assertLoopback(upstream);
  const timers=new Set<NodeJS.Timeout>();
  const requests:string[]=[];
  const server=createServer(async(req,res)=>{
    if(req.method!=="POST"||req.url!=="/"){res.writeHead(405);res.end();return;}
    let raw="",id:unknown=null;
    try{
      for await(const chunk of req){raw+=String(chunk);if(raw.length>16384){res.writeHead(413);res.end();return;}}
      const msg=record(JSON.parse(raw));
      id=msg.id;
      if(msg.jsonrpc!=="2.0"||typeof id!=="number"||typeof msg.method!=="string"||
          !ALLOWED.has(msg.method)||!Array.isArray(msg.params)){
        json(res,{jsonrpc:"2.0",id,error:{code:-32600,message:"Invalid or disallowed request"}});return;
      }
      const method=msg.method,params=msg.params;
      requests.push(method);
      const reply=(result:unknown)=>json(res,{jsonrpc:"2.0",id,result});
      const fail=(code:number)=>json(res,{jsonrpc:"2.0",id,error:{code,message:"Injected or proxied RPC error"}});
      if(fault==="timeout"){const timer=setTimeout(()=>{timers.delete(timer);reply("0x0");},timeoutMs*3+50);timers.add(timer);return;}
      if(fault==="http-error"){res.writeHead(503);res.end("Injected unavailable");return;}
      if(fault==="invalid-response"){json(res,{jsonrpc:"2.0",id:(id as number)+1,result:"0x7a69"});return;}
      if(fault==="wrong-chain"&&method==="eth_chainId"){reply("0x1");return;}
      if(fault==="behind-anchor"&&method==="eth_blockNumber"){reply("0x0");return;}
      if(fault==="anchor-mismatch"&&method==="eth_getBlockByNumber"){
        reply({number:anchor.blockNumber,hash:"0x"+"ab".repeat(32)});return;
      }
      if(method==="eth_getBalance"){
        if(fault==="unsupported-pin"){fail(-32602);return;}
        if(fault==="rpc-error"){fail(-32000);return;}
        if(fault==="latest-substitution"){reply(await rpc(upstream,method,[params[0],"latest"]));return;}
      }
      reply(await rpc(upstream,method,params));
    }catch(e){json(res,{jsonrpc:"2.0",id,error:{code:e instanceof RpcFailure&&e.code!==undefined?e.code:-32603,message:"Proxy request failed"}});}
  });
  await new Promise<void>((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",()=>resolve());});
  const address=server.address();
  if(!address||typeof address==="string"){server.close();throw new Error("No fault endpoint address");}
  return {
    id:fault,url:`http://127.0.0.1:${address.port}/`,requests,
    close:async()=>{for(const timer of timers)clearTimeout(timer);timers.clear();server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
  };
}
