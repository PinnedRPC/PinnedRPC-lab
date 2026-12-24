# Prior art and differentiation

PinnedRPC Lab is not the first RPC benchmark, fault proxy or anchored-state comparison tool.

- [EIP-1898](https://eips.ethereum.org/EIPS/eip-1898) specifies block-hash selectors. We exercise one balance path, not full conformance.
- [Ethereum Execution APIs](https://github.com/ethereum/execution-apis) defines standard RPC methods and tests.
- [Nethermind json-bench](https://github.com/NethermindEth/json-bench) compares RPC performance, schemas and consistency.
- [eth-rpc-proxy](https://github.com/aodhgan/eth-rpc-proxy) provides configurable RPC chaos behavior.
- [EVM State Anchor Audit](https://github.com/kenny-ish/evm-state-anchor-audit) is adjacent work comparing anchored provider responses.

Our narrower emphasis is a deterministic oracle-assisted failover regression matrix, combining an actual changed historical state, labeled failure controls, exact selector preservation, fail-closed tests and operational metrics. Reuse or contribute to existing work where appropriate. Novelty review is preliminary, not an exhaustive guarantee; project naming and availability are not verified.
