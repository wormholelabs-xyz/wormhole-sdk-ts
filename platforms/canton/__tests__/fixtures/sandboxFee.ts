// Responses recorded from a Canton 3.7.3 sandbox (dpm sandbox, JSON Ledger API) by the opt-in
// integration test of the core protocol (protocols/core/__tests__/integration/sandbox.test.ts,
// CANTON_FIXTURE_OUT), with wormhole-core-bridge 0.15.0 (package eac4e362): the core that charges
// a message fee of 7 units, and the allocations of its publisher. Recorded 2026-12-17. The parties
// are throwaway sandbox parties.

/** The guardianGovernance party of the recorded core with a message fee */
export const FEE_SANDBOX_GG =
  "feegg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1";
/** The fee recipient (feeCustody) */
export const FEE_SANDBOX_RECIPIENT =
  "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1";
/** The admin of the fee instrument TestCoin */
export const FEE_SANDBOX_INSTRUMENT_ADMIN =
  "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1";
/** The publisher: the sender of the recorded allocations */
export const FEE_SANDBOX_PUBLISHER =
  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1";

/** The CoreState with messageFee 7, as AcsDisclosureSource returned it */
export const FEE_SANDBOX_CORE_STATE = {
  role: "CoreState",
  templateId:
    "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07:Wormhole.Core.State:CoreState",
  contractId:
    "008ee10450fc8308f20979f60940887245627f2bb1cc95b7f2f31181671222f456ca121220642937cc4fa1f9bbff8ca7067940898590f0ed27bef139fd67b386d4fcee0242",
  createdEventBlob:
    "CgMyLjES3ggKRQCO4QRQ/IMI8gl59glAiHJFYn8rscyVt/LzEYFnEiL0VsoSEiBkKTfMT6H5u/+MpwZ5QImFkPDtJ77xOf1ns4bU/O4CQhIUd29ybWhvbGUtY29yZS1icmlkZ2UaZApAZWFjNGUzNjIwYjZmMzM5YmQzZDBmZTkxNzI5YjM5ZDQzNDc1MmIwOGUyYWYxYzNhNWIxM2FmYTA0ZjFmZmYwNxIIV29ybWhvbGUSBENvcmUSBVN0YXRlGglDb3JlU3RhdGUiuQVqtgUKWApWOlRmZWVnZy1teHJ6aHlicDo6MTIyMDA5YmU4YTU2OTQ3NWYzMWE0NzVhNGRlMmY3NGI1N2RkZWY1NmRmMjhkODQ2MzhmZjY5MmYzMmM1YWM0ZDA4ZDEKBQoDGJYBCgQKAhgCClgKVnJUCg5FbWl0dGVyQWRkcmVzcxJCQkAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA0CgQKAhgACo8CCowCYokCCoYCCgIYABL/AWr8AQr5AQr2AVrzAQrwAWrtAQpBCj9yPQoPR3VhcmRpYW5BZGRyZXNzEipCKGJlZmE0MjlkNTdjZDE4YjdmOGE0ZDkxYTJkYTlhYjRhZjA1ZDBmYmUKpwEKpAFSoQEKngFymwEKEUd1YXJkaWFuUHVibGljS2V5EoUBQoIBMDRkNGE0NjI5OTc5ZjBjOWZhMGYwYmI1NGVkZjMzZjg3YzhjNWExZjQyYzAzNTBhMzBkNjhmN2U5NjcwMjNlMzRlNDk1YThlYmY1MTAxMDM2ZDBmZDY2ZTNiMGE4YzdjNjFiNjVmY2VlYWY0ODdhYjNjZDFiNWI3YjUwYmViNzk3MAoECgIYDgoECgJSAApxCm9qbQpdCls6WWluc3RydW1lbnQtbXhyemh5YnA6OjEyMjAwOWJlOGE1Njk0NzVmMzFhNDc1YTRkZTJmNzRiNTdkZGVmNTZkZjI4ZDg0NjM4ZmY2OTJmMzJjNWFjNGQwOGQxCgwKCkIIVGVzdENvaW4KVgpUOlJmZWUtbXhyemh5YnA6OjEyMjAwOWJlOGE1Njk0NzVmMzFhNDc1YTRkZTJmNzRiNTdkZGVmNTZkZjI4ZDg0NjM4ZmY2OTJmMzJjNWFjNGQwOGQxCgQKAhgAKlJmZWUtbXhyemh5YnA6OjEyMjAwOWJlOGE1Njk0NzVmMzFhNDc1YTRkZTJmNzRiNTdkZGVmNTZkZjI4ZDg0NjM4ZmY2OTJmMzJjNWFjNGQwOGQxKlRmZWVnZy1teHJ6aHlicDo6MTIyMDA5YmU4YTU2OTQ3NWYzMWE0NzVhNGRlMmY3NGI1N2RkZWY1NmRmMjhkODQ2MzhmZjY5MmYzMmM1YWM0ZDA4ZDE55XCL2NliBgBCKgomCiQIARIge/1uZAMraGigRewY5qs59q4qTm9MApE/WxswRgKaiIEQHg==",
  synchronizerId:
    "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
  payload: {
    guardianGovernance:
      "feegg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
    chainId: "75",
    governanceChainId: "1",
    governanceContract: {
      tag: "EmitterAddress",
      value: "0000000000000000000000000000000000000000000000000000000000000004",
    },
    guardianSetIndex: "0",
    guardianSets: [
      [
        "0",
        {
          members: [
            {
              address: {
                tag: "GuardianAddress",
                value: "befa429d57cd18b7f8a4d91a2da9ab4af05d0fbe",
              },
              publicKey: {
                tag: "GuardianPublicKey",
                value:
                  "04d4a4629979f0c9fa0f0bb54edf33f87c8c5a1f42c0350a30d68f7e967023e34e495a8ebf5101036d0fd66e3b0a8c7c61b65fceeaf487ab3cd1b5b7b50beb7970",
              },
            },
          ],
        },
      ],
    ],
    messageFee: "7",
    messageFeeGovernanceTimestampSeconds: null,
    feeInstrument: {
      admin:
        "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
      id: "TestCoin",
    },
    feeRecipient:
      "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
    genesisGuardianSetIndex: "0",
  },
} as const;

/** The EmitterRegistry of the same core */
export const FEE_SANDBOX_EMITTER_REGISTRY = {
  role: "EmitterRegistry",
  templateId:
    "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07:Wormhole.Core.State:EmitterRegistry",
  contractId:
    "0033dd5bc1c90219884fc6509fea7ae5332b84864d60369c0e1c9ef6edf5b36038ca1212206b9dca75f66face17b351c248790fed95fbb36f65b50dee4b59c333cf802d221",
  createdEventBlob:
    "CgMyLjESnwQKRQAz3VvByQIZiE/GUJ/qeuUzK4SGTWA2nA4cnvbt9bNgOMoSEiBrncp19m+s4Xs1HCSHkP7ZX7s29ltQ3uS1nDM8+ALSIRIUd29ybWhvbGUtY29yZS1icmlkZ2UaagpAZWFjNGUzNjIwYjZmMzM5YmQzZDBmZTkxNzI5YjM5ZDQzNDc1MmIwOGUyYWYxYzNhNWIxM2FmYTA0ZjFmZmYwNxIIV29ybWhvbGUSBENvcmUSBVN0YXRlGg9FbWl0dGVyUmVnaXN0cnkiyAFqxQEKWApWOlRmZWVnZy1teHJ6aHlicDo6MTIyMDA5YmU4YTU2OTQ3NWYzMWE0NzVhNGRlMmY3NGI1N2RkZWY1NmRmMjhkODQ2MzhmZjY5MmYzMmM1YWM0ZDA4ZDEKXQpbOllpbnN0cnVtZW50LW14cnpoeWJwOjoxMjIwMDliZThhNTY5NDc1ZjMxYTQ3NWE0ZGUyZjc0YjU3ZGRlZjU2ZGYyOGQ4NDYzOGZmNjkyZjMyYzVhYzRkMDhkMQoECgIYAgoECgIYACpUZmVlZ2ctbXhyemh5YnA6OjEyMjAwOWJlOGE1Njk0NzVmMzFhNDc1YTRkZTJmNzRiNTdkZGVmNTZkZjI4ZDg0NjM4ZmY2OTJmMzJjNWFjNGQwOGQxOVCKoNjZYgYAQioKJgokCAESICX1cu5+i62ye1D/HUvbTx5q2EL0dNSs2hi64uMM81P8EB4=",
  synchronizerId:
    "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
  payload: {
    guardianGovernance:
      "feegg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
    onboardingFeeAdmin:
      "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
    registrationFee: "1",
    nextId: "0",
  },
} as const;

/**
 * The active-contracts response for the Allocation interface with its view, read as the
 * publisher at about 20:00:56 UTC: seven MockAllocations that the publisher funds. Four have
 * expired (0, 6 and 7 units to the fee recipient, 1 unit to another receiver). Three settle one
 * hour later: 8 units and 7 units to the fee recipient, and 7 units to another receiver.
 */
export const FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS = [
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 102,
          nodeId: 0,
          contractId:
            "00f3005809bb9d8e9682d98d2719f0289c272ddd15db25ff8eed2bbbfdb41403d0ca1212205f9bd4aea2a6350bf424ccb44eba5a9c27ce39d11e93fe32b8636aca35822213",
          templateId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-17T20:00:44.036Z",
                allocateBefore: "2026-12-17T20:00:44.036Z",
                settleBefore: "2026-12-17T20:00:44.036Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                receiver:
                  "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                amount: "0.0000000000",
                instrumentId: {
                  admin:
                    "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                  id: "TestCoin",
                },
                meta: {
                  values: {},
                },
              },
            },
          },
          createdEventBlob: "",
          interfaceViews: [
            {
              interfaceId:
                "93c942ae2b4c2ba674fb152fe38473c507bda4e82b4e4c5da55a552a9d8cce1d:Splice.Api.Token.AllocationV1:Allocation",
              viewStatus: {
                code: 0,
                message: "",
                details: [],
              },
              viewValue: {
                allocation: {
                  settlement: {
                    executor:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-17T20:00:44.036Z",
                    allocateBefore: "2026-12-17T20:00:44.036Z",
                    settleBefore: "2026-12-17T20:00:44.036Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    receiver:
                      "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    amount: "0.0000000000",
                    instrumentId: {
                      admin:
                        "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                      id: "TestCoin",
                    },
                    meta: {
                      values: {},
                    },
                  },
                },
                holdingCids: [],
                meta: {
                  values: {},
                },
              },
              implementationPackageId:
                "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
            },
          ],
          witnessParties: [
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          signatories: [
            "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          observers: [
            "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          createdAt: "2026-12-17T20:00:44.048250Z",
          packageName: "wormhole-core-bridge-test",
          representativePackageId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIIRIELB3Yew==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 145,
          nodeId: 0,
          contractId:
            "00c1083b5784b6fa8ca87690f4907de9a183aaef1feeae79b2e169eb4d13685130ca1212205c72c4688f1add57b2622a10017d2ef7d8b2067bead6209022801a4d851bf795",
          templateId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-17T20:00:51.406Z",
                allocateBefore: "2026-12-17T20:00:51.406Z",
                settleBefore: "2026-12-17T20:00:51.406Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                receiver:
                  "roguefee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                amount: "0.0000000001",
                instrumentId: {
                  admin:
                    "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                  id: "TestCoin",
                },
                meta: {
                  values: {},
                },
              },
            },
          },
          createdEventBlob: "",
          interfaceViews: [
            {
              interfaceId:
                "93c942ae2b4c2ba674fb152fe38473c507bda4e82b4e4c5da55a552a9d8cce1d:Splice.Api.Token.AllocationV1:Allocation",
              viewStatus: {
                code: 0,
                message: "",
                details: [],
              },
              viewValue: {
                allocation: {
                  settlement: {
                    executor:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-17T20:00:51.406Z",
                    allocateBefore: "2026-12-17T20:00:51.406Z",
                    settleBefore: "2026-12-17T20:00:51.406Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    receiver:
                      "roguefee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    amount: "0.0000000001",
                    instrumentId: {
                      admin:
                        "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                      id: "TestCoin",
                    },
                    meta: {
                      values: {},
                    },
                  },
                },
                holdingCids: [],
                meta: {
                  values: {},
                },
              },
              implementationPackageId:
                "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
            },
          ],
          witnessParties: [
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          signatories: [
            "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          observers: [
            "roguefee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          createdAt: "2026-12-17T20:00:51.410923Z",
          packageName: "wormhole-core-bridge-test",
          representativePackageId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIUxIELB3Yew==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 172,
          nodeId: 0,
          contractId:
            "008b5db1d405f4077e21e65e4049f300662114837c5ee60667d3561a29de735745ca121220f2ab58dcf0fe55d63d85488142c225d5d7a66c118e93ed88ff1c66e6f00c0e43",
          templateId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-17T20:00:54.619Z",
                allocateBefore: "2026-12-17T20:00:54.619Z",
                settleBefore: "2026-12-17T20:00:54.619Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                receiver:
                  "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                amount: "0.0000000006",
                instrumentId: {
                  admin:
                    "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                  id: "TestCoin",
                },
                meta: {
                  values: {},
                },
              },
            },
          },
          createdEventBlob: "",
          interfaceViews: [
            {
              interfaceId:
                "93c942ae2b4c2ba674fb152fe38473c507bda4e82b4e4c5da55a552a9d8cce1d:Splice.Api.Token.AllocationV1:Allocation",
              viewStatus: {
                code: 0,
                message: "",
                details: [],
              },
              viewValue: {
                allocation: {
                  settlement: {
                    executor:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-17T20:00:54.619Z",
                    allocateBefore: "2026-12-17T20:00:54.619Z",
                    settleBefore: "2026-12-17T20:00:54.619Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    receiver:
                      "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    amount: "0.0000000006",
                    instrumentId: {
                      admin:
                        "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                      id: "TestCoin",
                    },
                    meta: {
                      values: {},
                    },
                  },
                },
                holdingCids: [],
                meta: {
                  values: {},
                },
              },
              implementationPackageId:
                "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
            },
          ],
          witnessParties: [
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          signatories: [
            "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          observers: [
            "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          createdAt: "2026-12-17T20:00:54.622855Z",
          packageName: "wormhole-core-bridge-test",
          representativePackageId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIdhIELB3Yew==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 175,
          nodeId: 0,
          contractId:
            "001bbe0cebf7009204cf4af07a2b20328d072ba5cacd02d6f46823fad584a73fafca121220d4692087e9d0f9c7145d6271e8eacc7dc94baa512f99f1f7e63094c1183dee7c",
          templateId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-17T20:00:54.992Z",
                allocateBefore: "2026-12-17T20:00:54.992Z",
                settleBefore: "2026-12-17T20:00:54.992Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                receiver:
                  "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                amount: "0.0000000007",
                instrumentId: {
                  admin:
                    "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                  id: "TestCoin",
                },
                meta: {
                  values: {},
                },
              },
            },
          },
          createdEventBlob: "",
          interfaceViews: [
            {
              interfaceId:
                "93c942ae2b4c2ba674fb152fe38473c507bda4e82b4e4c5da55a552a9d8cce1d:Splice.Api.Token.AllocationV1:Allocation",
              viewStatus: {
                code: 0,
                message: "",
                details: [],
              },
              viewValue: {
                allocation: {
                  settlement: {
                    executor:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-17T20:00:54.992Z",
                    allocateBefore: "2026-12-17T20:00:54.992Z",
                    settleBefore: "2026-12-17T20:00:54.992Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    receiver:
                      "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    amount: "0.0000000007",
                    instrumentId: {
                      admin:
                        "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                      id: "TestCoin",
                    },
                    meta: {
                      values: {},
                    },
                  },
                },
                holdingCids: [],
                meta: {
                  values: {},
                },
              },
              implementationPackageId:
                "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
            },
          ],
          witnessParties: [
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          signatories: [
            "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          observers: [
            "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          createdAt: "2026-12-17T20:00:54.996542Z",
          packageName: "wormhole-core-bridge-test",
          representativePackageId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIdxIELB3Yew==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 178,
          nodeId: 0,
          contractId:
            "00833abcd2fae1f2b2436ee337d8d6a6df91eb4e466d9a403c15702b586f9644c2ca121220afb6b707830bfccafddfc4106a365012c1e1f0096d13acaa94439276c188c1c3",
          templateId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-17T20:00:55.328Z",
                allocateBefore: "2026-12-17T20:00:55.328Z",
                settleBefore: "2026-12-17T21:00:55.328Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                receiver:
                  "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                amount: "0.0000000008",
                instrumentId: {
                  admin:
                    "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                  id: "TestCoin",
                },
                meta: {
                  values: {},
                },
              },
            },
          },
          createdEventBlob: "",
          interfaceViews: [
            {
              interfaceId:
                "93c942ae2b4c2ba674fb152fe38473c507bda4e82b4e4c5da55a552a9d8cce1d:Splice.Api.Token.AllocationV1:Allocation",
              viewStatus: {
                code: 0,
                message: "",
                details: [],
              },
              viewValue: {
                allocation: {
                  settlement: {
                    executor:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-17T20:00:55.328Z",
                    allocateBefore: "2026-12-17T20:00:55.328Z",
                    settleBefore: "2026-12-17T21:00:55.328Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    receiver:
                      "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    amount: "0.0000000008",
                    instrumentId: {
                      admin:
                        "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                      id: "TestCoin",
                    },
                    meta: {
                      values: {},
                    },
                  },
                },
                holdingCids: [],
                meta: {
                  values: {},
                },
              },
              implementationPackageId:
                "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
            },
          ],
          witnessParties: [
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          signatories: [
            "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          observers: [
            "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          createdAt: "2026-12-17T20:00:55.332762Z",
          packageName: "wormhole-core-bridge-test",
          representativePackageId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIeBIELB3Yew==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 181,
          nodeId: 0,
          contractId:
            "001c520ff3c7e5e9417f9eae1502e6d4f0e85c3b96107c554c9469569e7366a73cca121220201cd63e45cf753b0be1a1eb996749b10fddab50d3a267a957a804996ffb3c12",
          templateId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-17T20:00:55.69Z",
                allocateBefore: "2026-12-17T20:00:55.69Z",
                settleBefore: "2026-12-17T21:00:55.69Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                receiver:
                  "roguefee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                amount: "0.0000000007",
                instrumentId: {
                  admin:
                    "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                  id: "TestCoin",
                },
                meta: {
                  values: {},
                },
              },
            },
          },
          createdEventBlob: "",
          interfaceViews: [
            {
              interfaceId:
                "93c942ae2b4c2ba674fb152fe38473c507bda4e82b4e4c5da55a552a9d8cce1d:Splice.Api.Token.AllocationV1:Allocation",
              viewStatus: {
                code: 0,
                message: "",
                details: [],
              },
              viewValue: {
                allocation: {
                  settlement: {
                    executor:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-17T20:00:55.69Z",
                    allocateBefore: "2026-12-17T20:00:55.69Z",
                    settleBefore: "2026-12-17T21:00:55.69Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    receiver:
                      "roguefee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    amount: "0.0000000007",
                    instrumentId: {
                      admin:
                        "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                      id: "TestCoin",
                    },
                    meta: {
                      values: {},
                    },
                  },
                },
                holdingCids: [],
                meta: {
                  values: {},
                },
              },
              implementationPackageId:
                "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
            },
          ],
          witnessParties: [
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          signatories: [
            "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          observers: [
            "roguefee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          createdAt: "2026-12-17T20:00:55.694113Z",
          packageName: "wormhole-core-bridge-test",
          representativePackageId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIeRIELB3Yew==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 184,
          nodeId: 0,
          contractId:
            "0010d614828e27e70252f4f85a182dcefd498859aacc9eeda5830ecdf9c0083543ca121220d366e2a47b1c523f7d4f567133c416ba183d517f46270d647791a7757474f85c",
          templateId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-17T20:00:56.074Z",
                allocateBefore: "2026-12-17T20:00:56.074Z",
                settleBefore: "2026-12-17T21:00:56.074Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                receiver:
                  "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                amount: "0.0000000007",
                instrumentId: {
                  admin:
                    "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                  id: "TestCoin",
                },
                meta: {
                  values: {},
                },
              },
            },
          },
          createdEventBlob: "",
          interfaceViews: [
            {
              interfaceId:
                "93c942ae2b4c2ba674fb152fe38473c507bda4e82b4e4c5da55a552a9d8cce1d:Splice.Api.Token.AllocationV1:Allocation",
              viewStatus: {
                code: 0,
                message: "",
                details: [],
              },
              viewValue: {
                allocation: {
                  settlement: {
                    executor:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-17T20:00:56.074Z",
                    allocateBefore: "2026-12-17T20:00:56.074Z",
                    settleBefore: "2026-12-17T21:00:56.074Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    receiver:
                      "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                    amount: "0.0000000007",
                    instrumentId: {
                      admin:
                        "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                      id: "TestCoin",
                    },
                    meta: {
                      values: {},
                    },
                  },
                },
                holdingCids: [],
                meta: {
                  values: {},
                },
              },
              implementationPackageId:
                "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
            },
          ],
          witnessParties: [
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          signatories: [
            "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          observers: [
            "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          createdAt: "2026-12-17T20:00:56.078083Z",
          packageName: "wormhole-core-bridge-test",
          representativePackageId:
            "c029ba0f4d1c039ccbf1d3b4dc68e719763f752cbea4ee335a094b38c6b52e5c",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIehIELB3Yew==",
  },
] as const;
