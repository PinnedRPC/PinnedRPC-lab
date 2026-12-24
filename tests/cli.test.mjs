import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";
const cli=fileURLToPath(new URL("../dist/cli.js",import.meta.url));
const run=(...args)=>spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:30000});
test("help documents expected-result exit contract",()=>{const r=run("--help");assert.equal(r.status,0);assert.match(r.stdout,/Exit codes: 0/);});
test("unsupported argument or conflicting output flags is usage error",()=>{
  assert.equal(run("--rpc","https://example.org").status,2);
  assert.equal(run("--json","--metrics").status,2);
});
test("JSON report: unavailable is expected fail-closed, not unexpected failure",{timeout:30000},()=>{
  const r=run("--scenario","unavailable","--json","--timeout-ms","500");
  assert.equal(r.status,0,r.stderr);
  const report=JSON.parse(r.stdout);assert.equal(report.passed,true);assert.equal(report.selection.selected,null);
});
