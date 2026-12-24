# Architecture

## Experiment stages
1. Spawn Anvil on a dynamically selected loopback port with Prague enabled and chain ID 31337. Validate name and chain ID. Use local unlocked fixture accounts.
2. Send 100 wei to a fixture address; record the mined head hash, height and balance at that hash. Compare to known fixture value and numbered historical read.
3. Send 200 more wei and independently verify latest is 300 while historical remains 100. This detects a pin silently substituted with latest.
4. Start separate loopback HTTP endpoints. They allow four read methods, either forwarding to the node or deterministically injecting a fault.
5. Probe the ordered pool. Check chain identity, head at or beyond the anchor, canonical block hash at reference height and pinned balance. Compare with the known reference balance. Never retry with a relaxed selector.
6. Select the first matching endpoint or return null. Record attempt observations, duration and expected outcomes. Clean up servers and child process.

| Outcome | Check |
| --- | --- |
| wrong-chain | Chain ID differs |
| behind-anchor | Head below required reference |
| anchor-mismatch | Missing/different hash at anchor height |
| unsupported-pin | Pinned read returns -32601 or -32602 |
| state-mismatch | Balance differs from reference |
| timeout | Per-request abort |
| http-error | Transport status not successful |
| invalid-response | Malformed envelope, mismatched ID or invalid quantity |
| rpc-error | Other structured JSON-RPC error |
| transport-error | Other request error |
| healthy | Bounded observations agree |

A provider may use the same error code for multiple problems: classifications are observations, not definitive diagnoses. "Behind anchor" is not a general head-lag monitor. The numbered hash check and requireCanonical selector do not prove server honesty.

## Public API

- runScenario("recover" | "healthy" | "unavailable", {anvilPath?, timeoutMs?}): typed ScenarioReport.
- probe(endpoint, anchor, timeoutMs): one endpoint.
- selectEndpoint(endpoints, anchor, timeoutMs): ordered failover; maximum 20 endpoints, unique bounded labels, loopback-only URLs.
- renderMetrics(report): Prometheus-format text.
- rpc(url, method, params, timeoutMs): local transport helper.

Reports contain schema version, scenario, client version, chain ID, anchor height/hash/address/value, latest value, expected outcomes, selection and attempt evidence. Amounts are decimal strings in wei or canonical hex quantities. Durations and ephemeral block hashes vary across runs. Timeout is per request, not a strict total SLA; each probe makes at most four sequential calls. Selection is a bounded test operation, not a request router.
