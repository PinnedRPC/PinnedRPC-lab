import {test} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {hash,quantity,rpc} from "../dist/rpc.js";

async function endpoint(fn){
  const server=createServer(async(req,res)=>{
    const chunks=[];
    for await(const chunk of req)chunks.push(chunk);
    const msg=JSON.parse(Buffer.concat(chunks).toString());
    const response=fn(msg);
    res.writeHead(response.status??200,{"content-type":"application/json"});
    res.end(JSON.stringify(response.body));
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  return {url:`http://127.0.0.1:${server.address().port}/`,close:()=>{server.closeAllConnections();return new Promise(r=>server.close(r));}};
}
test("hex quantity normalization",()=>{assert.equal(quantity("0xAB"),"0xab");assert.equal(quantity("0x0"),"0x0");});
test("noncanonical quantities fail",()=>{for(const input of ["0x00","0x","-1",1,null])assert.throws(()=>quantity(input),/Invalid canonical/);});
test("hash validates exact byte width",()=>{assert.equal(hash("0x"+"AA".repeat(32)),"0x"+"aa".repeat(32));assert.throws(()=>hash("0x1"));});
test("loopback restriction rejects remote and credential-bearing URLs",async()=>{
  for(const url of ["https://example.com/","http://127.0.0.1:123/other","http://a:pass@127.0.0.1:42/"])
    await assert.rejects(rpc(url,"eth_chainId"),/loopback/);
});
test("valid JSON-RPC response",async()=>{
  const e=await endpoint(msg=>({body:{jsonrpc:"2.0",id:msg.id,result:"0x1"}}));
  try{assert.equal(await rpc(e.url,"eth_chainId"),"0x1");}finally{await e.close();}
});
test("reject mismatched response ID",async()=>{
  const e=await endpoint(msg=>({body:{jsonrpc:"2.0",id:msg.id+1,result:"0x1"}}));
  try{await assert.rejects(rpc(e.url,"eth_chainId"),e=>e.kind==="invalid-response");}finally{await e.close();}
});
test("reject RPC response containing both result and error",async()=>{
  const e=await endpoint(msg=>({body:{jsonrpc:"2.0",id:msg.id,result:"0x1",error:{code:-32602,message:"invalid"}}}));
  try{await assert.rejects(rpc(e.url,"eth_chainId"),e=>e.kind==="invalid-response");}finally{await e.close();}
});
test("distinguish transport-level HTTP and JSON-RPC errors",async()=>{
  const a=await endpoint(()=>({status:503,body:{}}));
  const b=await endpoint(msg=>({body:{jsonrpc:"2.0",id:msg.id,error:{code:-32000,message:"fixture"}}}));
  try{
    await assert.rejects(rpc(a.url,"eth_chainId"),e=>e.kind==="http-error");
    await assert.rejects(rpc(b.url,"eth_chainId"),e=>e.kind==="rpc-error"&&e.code===-32000);
  }finally{await Promise.all([a.close(),b.close()]);}
});
