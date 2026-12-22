# Caillou Confidential Agent Allowance

This is a test-only confidential policy receipt prototype. It is not a wallet, custody product or payment system. The deployed BSC testnet contract (97) uses Zama FHE to enforce a cumulative encrypted allowance, returning encrypted approval decisions readable only by the assigned receipt reviewer.

## Demonstration

[Live demo and interactive testnet lab](https://nlq-design.github.io/caillou-zama-confidential-allowance/)
Open web/index.html via a static HTTP server, then select Verify live evidence. The verifier checks the chain ID, code, immutable roles, initialized policy, sender, target, transaction value, method and block of the deployed contract and its six subsequent transactions, and the five exact encrypted decision handles, plus eleven on-chain ACL permissions. No wallet or signing required. All test inputs are fictional; saved decryption results are labelled as such, not recomputed by the static verifier.
Run node web/test-verifier.cjs with Node 22+ for a real public RPC test and a negative tampered-handle replay.

[Watch the 2:43 pitch](https://nlq-design.github.io/caillou-zama-confidential-allowance/pitch/) · [X introduction thread](https://x.com/_andnlq/status/2135407508252745887)

## Evidence
- Contract: https://testnet.bscscan.com/address/0x93F12d27Ac279F764bf31072045F35B1918295Ff
- 7 successful end-to-end FHE checks: five true/false outcomes decrypted with an authorized reader, plus two NOT_ENTITLED access-control outcomes.
- 4 additional read-only negative tests: duplicate request, policy reset, unauthorized operator, foreign-sender-bound input proof.
- 7 transactions (deployment, policy and five requests); zero real assets transferred.
- 5 local mock tests precede, but are not counted as real FHE tests.

## Limitations
The operator knows the inputs. Public transaction metadata persists. Repeated probes can infer bounds from decrypted outcomes. The reader is immutable. No per-request purpose binding, time windows, revocation, actual transfer enforcement or independent security audit. The read-only demo presents a completed test run; a separate wallet-controlled frontend now supports fresh testnet deployment, initialization, encrypted request and authorized decryption. Do not claim mainnet readiness.

## Submission checklist
Zama track: https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon
Deadline Jan 15 2027, 23:59 UTC (Jan 16 00:59 Paris). Competitive pool of 10,000 cUSDT, up to 5 winners, not guaranteed income.
Required: public code repo, live demo, X thread/article, video at most three minutes.
This repository is the source and demo of a testnet research prototype. It is not a completed contest submission.

## Source and reproducibility
The Solidity source and dependency lockfile are under contract/. Compile and run the five mock tests with Node 24:
```sh
cd contract
npm ci --ignore-scripts
npm run compile
npm test
```
For the read-only UI, use any static HTTP server serving web/. For example, from this package root: python3 -m http.server 8080 --directory web. No wallet, relayer authentication or key material is required for verification of the deployed proof. The evidence/ directory contains raw recorded test results, including the dedicated testnet account addresses only. The read-only verifier has no network signing feature.

The first exact test deployment has an exhausted immutable allowance. The interactive web app supports a new instance and independent test wallets. Use the root index.html preview links. Build with Node 22.23+:
```sh
cd interactive
npm ci --ignore-scripts
npm run build -- --base ./
```
Serve the repository root on HTTPS or localhost after building the interactive frontend. Use separate disposable test-only wallet addresses; select BSC Testnet 97; initialize a fresh fictional cap, submit one request and switch to the assigned reviewer to decrypt. The user must confirm each transaction and permit. Never supply seed phrases/private keys to the frontend. The browser does not contain signing keys, and no server signs transactions.
 
Verified browser path: fresh contract https://testnet.bscscan.com/address/0x21EEF5A325cd34cd1cc9B53b50A28987E58Cf9e8 received encrypted allowance 100 and request 75, followed by authorized live APPROVED decryption. Browser-run evidence records the exact three on-chain transactions; a separate HTTPS test confirmed live reader decryption without another transaction. The original automated live run used isolated test-only lab signers via a local EIP-1193 test harness; the public frontend uses wallet-confirmed actions. Native phone wallet signing was not tested. No mainnet deployment, actual payment or claim of security audit is supported.
