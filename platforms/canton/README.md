# Canton

## Packages

`@wormhole-foundation/sdk-canton` (`platforms/canton`) is the Canton platform of the SDK.
It encodes Canton addresses and Daml values.
It reads contracts and disclosed contracts through the JSON Ledger API.
It submits transactions for a party that the participant hosts. The participant signs them.

`@wormhole-foundation/sdk-canton-core` (`platforms/canton/protocols/core`) is the Wormhole core protocol for Canton.
It publishes messages.
It reads the core state and parses the core contracts.

## Wormhole core package

The SDK pins one `wormhole-core` package.
The pin is `CORE_PACKAGE_ID` in `platforms/canton/src/constants.ts`.

| Item              | Value                                                              |
| ----------------- | ------------------------------------------------------------------ |
| Package           | `wormhole-core` 0.15.0                                             |
| Package id        | `1c9e2ffadec1637c8f908688643948a71527a58c00a41964fb0ca650acfb0225` |
| Source repository | `wormholelabs-xyz/wormhole`, branch `integration/canton`           |
| Source directory  | `canton/core`                                                      |

The test fixture `__tests__/fixtures/wormhole-core-0.15.0.dar` is a copy of this build.
The copy comes from `canton/dars/` in `wormholelabs-xyz/native-token-transfers`, branch `canton/migrate-ntt-layer`.
A unit test reads its main package id and compares it with `CORE_PACKAGE_ID`.

## Audit scope

The review base is tag `6.1.6` (commit `2a8ea439ef7c928aa0d0d139ec008c1a11909b2a`).
Review the diff from that commit to the head of `upstream-main`.

In scope:

- `platforms/canton/src`.
- `platforms/canton/protocols/core/src`.
- The Canton entries in `core/base/src/constants`.
- The package manifests `platforms/canton/package.json` and `platforms/canton/protocols/core/package.json`.
- The platform registration in `sdk/src` and `sdk/package.json`.
- The Canton workspace entries in the root `package.json` and `package-lock.json`.
- The Canton icon in `core/icons` (`chainIcons.ts`, `Canton.svg`).

Out of scope:

- The `__tests__` fixtures that contain responses from a Canton sandbox.
- The `wormhole-core` DAR fixture. Its source is in the wormhole repository.
- The build configuration: `tsconfig.esm.json`, `jest.config.ts`, `typedoc.json`, `.gitignore` and `sdk/tsconfig.esm.json`.

The tests in `__tests__` are evidence for the review.

## Build and test

Run these commands at the repository root:

1. Audit the lockfile: `npm audit --omit=dev`.
2. Install from the lockfile, without lifecycle scripts: `npm ci --ignore-scripts`. CI runs `npm ci` with the scripts. The build and the tests below pass without them.
3. Check the registry signatures: `npm audit signatures`.
4. Build all packages: `npm run build`.
5. Test the platform: `npm test -w platforms/canton`.
6. Test the core protocol: `npm test -w platforms/canton/protocols/core`.

The sandbox integration test runs only with the environment variable `CANTON_JSON_API_URL`.
It is in `platforms/canton/protocols/core/__tests__/integration/sandbox.test.ts`.
Its file header lists the other variables.
