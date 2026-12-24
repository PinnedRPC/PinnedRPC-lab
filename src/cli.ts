#!/usr/bin/env node
import {parseArgs} from "node:util";
import {runScenario,renderMetrics,type Scenario} from "./index.js";
const usage=`PinnedRPC Lab v0.1.0
Usage: pinnedrpc [--scenario recover|unavailable|healthy] [--json|--metrics] [--anvil PATH] [--timeout-ms N]
Local Anvil and injected loopback RPC failures only. No wallet or public RPC required.
Exit codes: 0 expected experiment outcomes; 1 unexpected results; 2 usage or execution error.`;
try{
  const {values}=parseArgs({strict:true,allowPositionals:false,options:{
    help:{type:"boolean",short:"h"},scenario:{type:"string",default:"recover"},json:{type:"boolean"},metrics:{type:"boolean"},
    anvil:{type:"string"},"timeout-ms":{type:"string",default:"350"}
  }});
  if(values.help)console.log(usage);
  else{
    if(values.json&&values.metrics)throw new Error("Choose either --json or --metrics");
    const r=await runScenario(values.scenario as Scenario,{anvilPath:values.anvil,timeoutMs:Number(values["timeout-ms"])});
    if(values.json)console.log(JSON.stringify(r,null,2));
    else if(values.metrics)process.stdout.write(await renderMetrics(r));
    else {
      console.log(`PinnedRPC Lab / ${r.scenario}: ${r.passed?"PASS":"FAIL"}`);
      console.log(`Anchor balance: ${r.anchor.expectedBalanceWei} wei | latest: ${r.latestBalanceWei} wei`);
      for(const a of r.selection.attempts)console.log(`${a.endpoint.padEnd(21)} ${a.outcome.padEnd(19)} ${a.elapsedMs.toFixed(1)} ms | ${a.step}`);
      console.log(`Selected: ${r.selection.selected??"none (fail closed)"}`);
      console.log("Local oracle-assisted fixture only; not a production RPC assurance.");
    }
    process.exitCode=r.passed?0:1;
  }
}catch(e){console.error(`PinnedRPC: ${e instanceof Error?e.message:String(e)}`);process.exitCode=2;}
