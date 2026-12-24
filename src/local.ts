import {spawn,type ChildProcess} from "node:child_process";
import {createServer} from "node:net";
import {setTimeout as sleep} from "node:timers/promises";
import {hash,quantity,record,rpc} from "./rpc.js";
import type {Anchor,Hex} from "./types.js";
async function availablePort():Promise<number>{
  const server=createServer();
  return new Promise((resolve,reject)=>{
    server.once("error",reject);
    server.listen(0,"127.0.0.1",()=>{
      const addr=server.address();
      if(!addr||typeof addr==="string"){server.close();reject(new Error("Unable to allocate port"));return;}
      server.close(e=>e?reject(e):resolve(addr.port));
    });
  });
}
async function stop(child:ChildProcess){
  if(!child.pid||child.exitCode!==null||child.signalCode!==null)return;
  const exited=new Promise<void>(r=>child.once("exit",()=>r()));
  child.kill("SIGTERM");
  await Promise.race([exited,sleep(1000)]);
  if(child.exitCode===null&&child.signalCode===null){child.kill("SIGKILL");await Promise.race([exited,sleep(1000)]);}
}
export async function startAnvil(binary="anvil"){
  const port=await availablePort();
  const url=`http://127.0.0.1:${port}/`;
  const child=spawn(binary,["--host","127.0.0.1","--port",String(port),"--chain-id","31337","--hardfork","prague","--silent"],{stdio:["ignore","ignore","pipe"],windowsHide:true});
  let error:Error|undefined,stderr="";
  child.on("error",e=>{error=e;});child.stderr?.on("data",d=>{stderr=(stderr+String(d)).slice(-1000);});
  try{
    for(let i=0;i<100;i++){
      if(error)throw new Error(`Cannot start Anvil: ${error.message}`);
      if(child.exitCode!==null||child.signalCode!==null)throw new Error(`Anvil exited: ${stderr}`);
      try{
        const version=await rpc(url,"web3_clientVersion",[],200);
        const chainId=quantity(await rpc(url,"eth_chainId",[],200));
        if(typeof version==="string"&&/anvil/i.test(version)&&chainId==="0x7a69")
          return {url,version,close:()=>stop(child)};
      }catch{/* wait for node */}
      await sleep(75);
    }
    throw new Error("Anvil startup timed out");
  }catch(e){await stop(child);throw e;}
}
export async function makeAnchor(url:string):Promise<{anchor:Anchor;latestBalanceWei:string}>{
  const list=await rpc(url,"eth_accounts");
  if(!Array.isArray(list)||typeof list[0]!=="string"||!/^0x[0-9a-fA-F]{40}$/.test(list[0]))throw new Error("Missing local funded account");
  const address="0x0000000000000000000000000000000000001234" as Hex;
  const send=async(value:Hex)=>{
    const tx=hash(await rpc(url,"eth_sendTransaction",[{from:list[0],to:address,value,gas:"0x5208"}]));
    for(let i=0;i<100;i++){
      const result=await rpc(url,"eth_getTransactionReceipt",[tx]);
      if(result===null){await sleep(25);continue;}
      const receipt=record(result);
      if(quantity(receipt.status)!=="0x1")throw new Error("Fixture transfer failed");
      return;
    }
    throw new Error("Fixture transaction receipt timed out");
  };
  await send("0x64");
  const block=record(await rpc(url,"eth_getBlockByNumber",["latest",false]));
  const blockNumber=quantity(block.number),blockHash=hash(block.hash);
  const expected=quantity(await rpc(url,"eth_getBalance",[address,{blockHash,requireCanonical:true}]));
  const byNumber=quantity(await rpc(url,"eth_getBalance",[address,blockNumber]));
  if(BigInt(expected)!==100n||expected!==byNumber)throw new Error("Reference controls disagree");
  await send("0xc8");
  const latest=quantity(await rpc(url,"eth_getBalance",[address,"latest"]));
  const historical=quantity(await rpc(url,"eth_getBalance",[address,{blockHash,requireCanonical:true}]));
  if(BigInt(latest)!==300n||historical!==expected)throw new Error("Historical reference was not preserved");
  return {anchor:{chainId:quantity(await rpc(url,"eth_chainId")),blockNumber,blockHash,address,expectedBalanceWei:BigInt(expected).toString()},latestBalanceWei:BigInt(latest).toString()};
}
