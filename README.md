# PinnedRPC Lab

**Test whether blockchain RPC failover preserves the state your application actually requested.**

[Quick start](#quick-start) · [Experiment results](#what-works-today) · [Engineering opportunities](OPPORTUNITIES.md) · [ETH / USDC rewards](FUNDING.md) · [Architecture](docs/ARCHITECTURE.md)

Ethereum applications cannot assume a reachable RPC endpoint is safe for a historical query. A backup may be behind the requested block, silently use the latest state, serve a different chain, or reject a block-hash selector. PinnedRPC Lab investigates **semantic reliability under failure**, not just uptime.

**Who should join?** Web3 DevOps engineers, SREs, platform and infrastructure engineers, node operators, backend engineers and EVM client specialists. Help turn reproducible fault experiments into practical integration and regression tests.

> **Funding status: no active paid tasks.** The premium ETH/USDC compensation model is a proposal. Paid work requires confirmed funds and written agreement before work begins. [View the reward policy](FUNDING.md).

## Quick start

Requirements: Node.js 22.14+ (24 recommended), npm 10+, Linux/macOS or WSL2. Initial package installation requires internet. The pinned Anvil binary is installed through npm. No external RPC, credentials, wallet connection or real ETH is required.

    npm ci
    npm test
    npm run demo
    npm run matrix

Other experiments:

    npm run demo -- --scenario unavailable
    npm run demo -- --scenario healthy
    npm run report -- --scenario recover
    npm run metrics --silent > pinnedrpc.prom

If packaged Anvil is unavailable, install a compatible trusted Foundry release, then pass --anvil /absolute/path/to/anvil. Native Windows/macOS have not been verified here.

## What works today

A fresh Anvil chain sends 100 wei to a fixture address, records the block hash and balance, then sends 200 more wei. The reference balance is 100 wei; the latest balance is 300 wei. Separate loopback HTTP fault endpoints ask the real local node for the **same block hash** using an EIP-1898 selector.

| Failure fixture | Expected decision |
| --- | --- |
| Timeout | Reject |
| HTTP 503 | Reject |
| Invalid response ID | Reject |
| Wrong chain ID | Reject |
| Head behind anchor | Reject |
| Different canonical block at reference height | Reject |
| Unsupported block-hash selector | Reject |
| Other JSON-RPC error | Reject |
| Silent substitution of latest state | Reject (300 != 100) |
| Healthy endpoint | Select |

Three scenarios exercise positive control, recovery and fail-closed behavior. The matrix writes JSON and Prometheus-format snapshots to reports/; [actual example evidence](examples/matrix.json) is included. Experiment PASS indicates expected observed outcomes, including intentional rejection of bad endpoints.

    immutable anchor (hash + known reference)
                      |
          ordered fault endpoint pool
                      |
      chain -> head -> canonical hash
                      |
            EIP-1898 pinned balance
                      |
        compare to reference or reject
                      |
       healthy endpoint / fail closed

## API

    import { runScenario, renderMetrics } from "./dist/index.js";

    const report = await runScenario("recover", { timeoutMs: 500 });
    console.log(report.selection.selected);
    console.log(await renderMetrics(report));

The TypeScript module also exports typed probe and ordered selection functions. Its npm package is not published (name availability not verified). The CLI emits text, JSON or Prometheus exposition. Exit codes: 0 = expected fixture outcomes; 1 = unexpected outcomes; 2 = usage/execution error. "Unavailable" returning 0 is a successful test of failure-closed behavior, not a healthy service.

## Operate and extend the lab

- [Operations guide](docs/OPERATIONS.md): reports, metrics, optional container and Kubernetes job.
- [Architecture](docs/ARCHITECTURE.md): protocol, failure taxonomy and API.
- [Threat model](docs/THREAT_MODEL.md): assumptions and limits.
- [Prior art](docs/PRIOR_ART.md): how the project complements existing tools.
- [Validation record](docs/VALIDATION.md): tested environment and results.
- [Roadmap](ROADMAP.md), [contribution workflow](CONTRIBUTING.md), [opportunities](OPPORTUNITIES.md).
- [Governance](GOVERNANCE.md), [security disclosures](SECURITY.md).

**Important:** v0.1.0 is an oracle-assisted research prototype. It uses a known balance and a single real local node behind synthetic fault endpoints. It is not a production RPC gateway, trustless verifier, full EIP-1898 conformance suite, actual reorg simulator or provider benchmark. Container and Kubernetes configurations are for review; they were not run in the validation environment.

Original code licensed Apache-2.0. No published packages, partner affiliation, active reward program or token.
