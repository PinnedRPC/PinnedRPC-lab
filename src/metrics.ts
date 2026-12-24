import {Gauge,Registry} from "@prometheus-io/client";
import type {ScenarioReport} from "./types.js";
/** Exposition snapshot, not a long-running Prometheus exporter. */
export async function renderMetrics(report:ScenarioReport):Promise<string>{
  const registers=[new Registry()];
  const labels=["scenario","endpoint","outcome"] as const;
  const attempts=new Gauge({name:"pinnedrpc_attempt_result",help:"One observed endpoint attempt in this local experiment",labelNames:labels,registers});
  const latency=new Gauge({name:"pinnedrpc_attempt_duration_seconds",help:"Elapsed seconds for endpoint probe",labelNames:labels,registers});
  const success=new Gauge({name:"pinnedrpc_experiment_pass",help:"Whether observed fixture results matched expected outcomes",labelNames:["scenario"],registers});
  const selection=new Gauge({name:"pinnedrpc_endpoint_selected",help:"Whether a healthy endpoint was selected",labelNames:["scenario"],registers});
  for(const a of report.selection.attempts){
    const label={scenario:report.scenario,endpoint:a.endpoint,outcome:a.outcome};
    attempts.set(label,1);latency.set(label,a.elapsedMs/1000);
  }
  success.set({scenario:report.scenario},report.passed?1:0);
  selection.set({scenario:report.scenario},report.selection.selected?1:0);
  return registers[0]!.metrics();
}
