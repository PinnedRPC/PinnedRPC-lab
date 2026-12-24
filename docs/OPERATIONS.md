# Operations guide

## Local reports and metrics

Run npm ci, npm test and npm run matrix. The matrix produces reports/matrix.json and per-scenario Prometheus exposition snapshots. For a standalone snapshot, run:

    npm run metrics --silent > pinnedrpc.prom

| Metric | Meaning |
| --- | --- |
| pinnedrpc_attempt_result | Observed endpoint and outcome label set |
| pinnedrpc_attempt_duration_seconds | Elapsed time of complete probe |
| pinnedrpc_experiment_pass | 1 if expected outcomes matched |
| pinnedrpc_endpoint_selected | 1 if a healthy endpoint was selected |

Metrics are gauges, not cumulative counters or live traffic. For textfile-collector use, write a successful snapshot to a temporary file and atomically move to a configured collector directory. Treat old files as stale evidence. See [Prometheus exposition format](https://prometheus.io/docs/instrumenting/exposition_formats/).

## Optional container

    docker build -t pinnedrpc-lab:local .
    docker run --rm pinnedrpc-lab:local
    docker run --rm pinnedrpc-lab:local --scenario unavailable --json

The Dockerfile uses a non-root user and npm lockfile. No ports or wallet volumes are needed. Docker was unavailable in the validation environment; review this untested deployment configuration.

## Optional Kubernetes job

Make the image available in a disposable development cluster and review namespace, permissions and resources.

    kubectl apply -f ops/kubernetes-job.yaml
    kubectl logs job/pinnedrpc-lab
    kubectl delete -f ops/kubernetes-job.yaml

The Job does not create a public Service, Secret or Ingress. It has not been run here. Do not apply to a production cluster. Successful Job means expected scenario outcomes matched, not that production RPC is healthy.

## Incident workflow

Inspect the JSON report; identify the failing stage; compare observed balance and reference block; preserve report for review; add a reproducible regression test. Clearly document ground truth and limits.
