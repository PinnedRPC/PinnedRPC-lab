import {test} from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {probe,selectEndpoint} from "../dist/index.js";
const anchor={chainId:"0x7a69",blockNumber:"0x1",blockHash:"0x"+"aa".repeat(32),address:"0x"+"12".repeat(20),expectedBalanceWei:"100"};
async function fixture(handler){
  const calls=[];
  const server=createServer(async(req,res)=>{
    let data="";for await(const chunk of req)data+=chunk;
    const msg=JSON.parse(data);calls.push({method:msg.method,params:msg.params});
    const result=handler(msg);
    res.writeHead(200,{"content-type":"application/json"});res.end(JSON.stringify({jsonrpc:"2.0",id:msg.id,...result}));
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  return {id:"fixture",url:`http://127.0.0.1:${server.address().port}/`,calls,close:()=>{server.closeAllConnections();return new Promise(r=>server.close(r));}};
}
function standard(msg){
  switch(msg.method){
    case "eth_chainId":return {result:anchor.chainId};
    case "eth_blockNumber":return {result:"0x2"};
    case "eth_getBlockByNumber":return {result:{number:anchor.blockNumber,hash:anchor.blockHash}};
    case "eth_getBalance":return {result:"0x64"};
    default:throw Error("Unexpected method");
  }
}
test("uses exact hash selector and never latest",async()=>{
  const f=await fixture(standard);
  try{
    const result=await probe(f,anchor,500);
    assert.equal(result.outcome,"healthy");
    assert.equal(result.observedBalanceWei,"100");
    assert.deepEqual(f.calls.at(-1),{method:"eth_getBalance",params:[anchor.address,{blockHash:anchor.blockHash,requireCanonical:true}]});
    assert.ok(!JSON.stringify(f.calls).includes('"latest"'));
  }finally{await f.close();}
});
test("hash rejection fails without a latest or block-number retry",async()=>{
  const f=await fixture(msg=>msg.method==="eth_getBalance"?{error:{code:-32602,message:"unsupported"}}:standard(msg));
  try{
    assert.equal((await probe(f,anchor,500)).outcome,"unsupported-pin");
    assert.equal(f.calls.filter(c=>c.method==="eth_getBalance").length,1);
  }finally{await f.close();}
});
test("empty pool fails closed",async()=>assert.deepEqual(await selectEndpoint([],anchor),{selected:null,attempts:[]}));
test("duplicate endpoint IDs are rejected before probes",async()=>{
  const e={id:"duplicate",url:"http://127.0.0.1:1/"};
  await assert.rejects(selectEndpoint([e,e],anchor),/duplicate/);
});
test("invalid anchor is rejected before any connection",async()=>await assert.rejects(selectEndpoint([],{...anchor,expectedBalanceWei:"-1"}),/reference balance/));
test("first healthy endpoint short-circuits the rest",async()=>{
  const f=await fixture(standard);
  try{
    const result=await selectEndpoint([f,{id:"unused",url:"http://127.0.0.1:1/"}],anchor,500);
    assert.equal(result.selected,"fixture");assert.equal(result.attempts.length,1);
  }finally{await f.close();}
});
