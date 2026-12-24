import type {Fault,Outcome,Scenario,ScenarioReport} from "./types.js";
import {startAnvil,makeAnchor} from "./local.js";
import {startFaultEndpoint} from "./faults.js";
import {selectEndpoint} from "./probe.js";
const faulty:Fault[]=["timeout","http-error","invalid-response","wrong-chain","behind-anchor","anchor-mismatch","unsupported-pin","rpc-error","latest-substitution"];
const expected=(fault:Fault):Outcome=>fault==="latest-substitution"?"state-mismatch":fault;
export async function runScenario(scenario:Scenario="recover",options:{anvilPath?:string;timeoutMs?:number}={}):Promise<ScenarioReport>{
  if(!["recover","unavailable","healthy"].includes(scenario))throw new Error("Unknown scenario");
  const timeoutMs=options.timeoutMs??350;
  if(!Number.isInteger(timeoutMs)||timeoutMs<100||timeoutMs>5000)throw new Error("Experiment timeout must be 100-5000 ms");
  const local=await startAnvil(options.anvilPath);
  const endpoints:Awaited<ReturnType<typeof startFaultEndpoint>>[]=[];
  try {
    const {anchor,latestBalanceWei}=await makeAnchor(local.url);
    const faults:Fault[]=scenario==="healthy"?["healthy"]:scenario==="recover"?[...faulty,"healthy"]:faulty;
    for(const fault of faults)endpoints.push(await startFaultEndpoint(local.url,fault,anchor,timeoutMs));
    const selection=await selectEndpoint(endpoints,anchor,timeoutMs);
    const expectedOutcomes=faults.map(expected);
    const expectedSelected=scenario==="unavailable"?null:"healthy";
    const passed=selection.selected===expectedSelected&&selection.attempts.length===expectedOutcomes.length&&
      selection.attempts.every((a,i)=>a.endpoint===faults[i]&&a.outcome===expectedOutcomes[i]);
    return {schemaVersion:"1.0",scenario,environment:{clientVersion:local.version,chainId:anchor.chainId,timeoutMs},
      anchor,latestBalanceWei,expectedOutcomes,expectedSelected,selection,passed};
  }finally{
    try{await Promise.allSettled(endpoints.map(e=>e.close()));}finally{await local.close();}
  }
}
