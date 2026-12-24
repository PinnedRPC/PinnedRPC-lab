import {mkdir,writeFile} from "node:fs/promises";
import {runScenario,renderMetrics} from "../dist/index.js";
const reports=[];
await mkdir("reports",{recursive:true});
for(const scenario of ["healthy","recover","unavailable"]){
  const r=await runScenario(scenario,{timeoutMs:500});reports.push(r);
  await writeFile(`reports/${scenario}.prom`,await renderMetrics(r));
  console.log(`${scenario.padEnd(12)} ${r.passed?"PASS":"FAIL"} selected=${r.selection.selected??"none"} attempts=${r.selection.attempts.length}`);
}
await writeFile("reports/matrix.json",JSON.stringify({schemaVersion:"1.0",reports},null,2)+"\n");
console.log("Wrote reports/matrix.json and per-scenario metric snapshots");
if(reports.some(r=>!r.passed))process.exitCode=1;
