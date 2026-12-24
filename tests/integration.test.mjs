import {test} from "node:test";
import assert from "node:assert/strict";
import {runScenario,renderMetrics} from "../dist/index.js";
const rejects=["timeout","http-error","invalid-response","wrong-chain","behind-anchor","anchor-mismatch","unsupported-pin","rpc-error","state-mismatch"];
test("real chain: nine faults rejected; healthy selected at unchanged reference",{timeout:30000},async()=>{
  const r=await runScenario("recover",{timeoutMs:500});
  assert.equal(r.passed,true);assert.equal(r.selection.selected,"healthy");
  assert.equal(r.anchor.expectedBalanceWei,"100");assert.equal(r.latestBalanceWei,"300");
  assert.deepEqual(r.selection.attempts.map(a=>a.outcome),[...rejects,"healthy"]);
  assert.equal(r.selection.attempts.find(a=>a.endpoint==="latest-substitution").observedBalanceWei,"300");
  assert.equal(r.selection.attempts.at(-1).observedBalanceWei,"100");
  const metrics=await renderMetrics(r);
  assert.match(metrics,/pinnedrpc_experiment_pass\{scenario="recover"\} 1/);
  assert.match(metrics,/pinnedrpc_attempt_result\{scenario="recover",endpoint="latest-substitution",outcome="state-mismatch"\} 1/);
});
test("all faulty endpoints must fail closed",{timeout:30000},async()=>{
  const r=await runScenario("unavailable",{timeoutMs:500});
  assert.equal(r.passed,true);assert.equal(r.selection.selected,null);
  assert.deepEqual(r.selection.attempts.map(a=>a.outcome),rejects);
  assert.match(await renderMetrics(r),/pinnedrpc_endpoint_selected\{scenario="unavailable"\} 0/);
});
test("healthy-only positive control",{timeout:30000},async()=>{
  const r=await runScenario("healthy");
  assert.equal(r.passed,true);assert.equal(r.selection.attempts.length,1);assert.equal(r.selection.selected,"healthy");
});
test("scenario validation and missing binary fail explicitly",{timeout:10000},async()=>{
  await assert.rejects(runScenario("unknown"),/Unknown scenario/);
  await assert.rejects(runScenario("recover",{timeoutMs:0}),/timeout/);
  await assert.rejects(runScenario("healthy",{anvilPath:"pinnedrpc-not-installed"}),/Cannot start Anvil/);
});
