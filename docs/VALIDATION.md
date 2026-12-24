# Validation record

Validated on Linux with Node.js 24.24.0, npm 11.21.3, TypeScript 5.9.3 and Anvil 1.7.1.

- npm test: 21 tests passed; no failures or skipped tests.
- npm run matrix: healthy PASS (1 probe, healthy selected); recover PASS (9 fault rejections and healthy selected); unavailable PASS (9 fault rejections, no selection).
- Real local transfers: 100 wei at the anchor, 300 wei at latest; the historical balance remained 100 wei.
- JSON and Prometheus text snapshots are included in examples/.

The endpoints simulate failures around a single real local chain. This is not a provider performance benchmark or a production security audit. Docker, Kubernetes, remote GitHub Actions, other operating systems, and other execution-client implementations have not been validated here. Live dependency vulnerability review is still required before deployment.
