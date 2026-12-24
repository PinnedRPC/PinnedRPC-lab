# Threat model

Research question: does a bounded read-only RPC failover test preserve a known reference instead of silently switching to different state?

Trusted: workstation, installed Anvil and npm packages, fixture setup and known reference. Fault actors intentionally simulate failures; they are not external adversaries. Local unlocked accounts and test funds must not be reused on public chains.

Controls: loopback bind, explicit URL restriction, no redirects, no public URL/wallet accepted, four read-only methods exposed by mock endpoints, per-request deadline, strict response ID/version/shape, canonical quantity/hash checks, no fallback to latest, closed result if no endpoint matches, normal and handled-error process cleanup.

Limitations:
- A malicious provider can fabricate matching values. The reference is an oracle, not a proof. No quorum or light-client validation.
- One local node with synthetic failures; no independent client consensus, real network partition or actual reorg.
- Matching historical balance does not prove every RPC method or future query. Numbered check and hash read are not atomic.
- Port allocation has a bind/release race; use a trusted workstation or isolated container. No adversarial resource exhaustion hardening or interruption guarantees.
- Per-request timeout, not global SLO. No live health cache, authentication, TLS, credential handling or production monitoring.
- Metrics are snapshots, not live performance data. Never treat this fixture as a provider SLA.

Do not expose fault servers to public networks or use this software to authorize production transactions. No live compensation system is deployed.
