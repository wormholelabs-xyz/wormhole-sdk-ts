// Responses recorded from a Canton 3.7.3 sandbox (dpm sandbox, JSON Ledger API) by the opt-in
// integration test of the core protocol (protocols/core/__tests__/integration/sandbox.test.ts,
// CANTON_FIXTURE_OUT), with wormhole-core 0.15.0 (package 1c9e2ffa): the core that charges a
// message fee of 7 units, and the allocations of its publisher. Recorded 2026-12-11. The parties
// are throwaway sandbox parties.

/** The guardianGovernance party of the recorded core with a message fee */
export const FEE_SANDBOX_GG =
  "feegg-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97";
/** The fee recipient (feeCustody) */
export const FEE_SANDBOX_RECIPIENT =
  "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97";
/** The admin of the fee instrument TestCoin */
export const FEE_SANDBOX_INSTRUMENT_ADMIN =
  "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97";
/** The publisher: the sender of the recorded allocations */
export const FEE_SANDBOX_PUBLISHER =
  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97";

/** The CoreState with messageFee 7, as AcsDisclosureSource returned it */
export const FEE_SANDBOX_CORE_STATE = {
  role: "CoreState",
  templateId:
    "1c9e2ffadec1637c8f908688643948a71527a58c00a41964fb0ca650acfb0225:Wormhole.Core.State:CoreState",
  contractId:
    "00206983cbd925eebe056abceaa7252b48df9a9e118dfb695b76d91367aac9bc42ca121220e1fd981acb0e1776838c06f01248c82ce9e7bf9d30c64904c972071d5ab3c1a9",
  createdEventBlob:
    "CgMyLjES1wgKRQAgaYPL2SXuvgVqvOqnJStI35qeEY37aVt22RNnqsm8QsoSEiDh/Zgayw4XdoOMBvASSMgs6ee/nTDGSQTJcgcdWrPBqRINd29ybWhvbGUtY29yZRpkCkAxYzllMmZmYWRlYzE2MzdjOGY5MDg2ODg2NDM5NDhhNzE1MjdhNThjMDBhNDE5NjRmYjBjYTY1MGFjZmIwMjI1EghXb3JtaG9sZRIEQ29yZRIFU3RhdGUaCUNvcmVTdGF0ZSK5BWq2BQpYClY6VGZlZWdnLW14ajhqYWJ6OjoxMjIwYTgzNTEzNWY3YzQwYmJlMDY2MDgzNzA4NWMxMDUyOThlZDUwNzBlMjE1MDkyZGZlNWY2NDY0ZTdlN2I3Y2E5NwoFCgMYlgEKBAoCGAIKWApWclQKDkVtaXR0ZXJBZGRyZXNzEkJCQDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDQKBAoCGAAKjwIKjAJiiQIKhgIKAhgAEv8BavwBCvkBCvYBWvMBCvABau0BCkEKP3I9Cg9HdWFyZGlhbkFkZHJlc3MSKkIoYmVmYTQyOWQ1N2NkMThiN2Y4YTRkOTFhMmRhOWFiNGFmMDVkMGZiZQqnAQqkAVKhAQqeAXKbAQoRR3VhcmRpYW5QdWJsaWNLZXkShQFCggEwNGQ0YTQ2Mjk5NzlmMGM5ZmEwZjBiYjU0ZWRmMzNmODdjOGM1YTFmNDJjMDM1MGEzMGQ2OGY3ZTk2NzAyM2UzNGU0OTVhOGViZjUxMDEwMzZkMGZkNjZlM2IwYThjN2M2MWI2NWZjZWVhZjQ4N2FiM2NkMWI1YjdiNTBiZWI3OTcwCgQKAhgOCgQKAlIACnEKb2ptCl0KWzpZaW5zdHJ1bWVudC1teGo4amFiejo6MTIyMGE4MzUxMzVmN2M0MGJiZTA2NjA4MzcwODVjMTA1Mjk4ZWQ1MDcwZTIxNTA5MmRmZTVmNjQ2NGU3ZTdiN2NhOTcKDAoKQghUZXN0Q29pbgpWClQ6UmZlZS1teGo4amFiejo6MTIyMGE4MzUxMzVmN2M0MGJiZTA2NjA4MzcwODVjMTA1Mjk4ZWQ1MDcwZTIxNTA5MmRmZTVmNjQ2NGU3ZTdiN2NhOTcKBAoCGAAqUmZlZS1teGo4amFiejo6MTIyMGE4MzUxMzVmN2M0MGJiZTA2NjA4MzcwODVjMTA1Mjk4ZWQ1MDcwZTIxNTA5MmRmZTVmNjQ2NGU3ZTdiN2NhOTcqVGZlZWdnLW14ajhqYWJ6OjoxMjIwYTgzNTEzNWY3YzQwYmJlMDY2MDgzNzA4NWMxMDUyOThlZDUwNzBlMjE1MDkyZGZlNWY2NDY0ZTdlN2I3Y2E5NzkV1LWsXmIGAEIqCiYKJAgBEiAFI+xDGKV77tyZBDDgWjQ2/4KCCT6rwuQ5MtugNyiWpxAe",
  synchronizerId:
    "synchronizer-1::12208bc2144025c9f0781f36b843d7f8de007d0e7202328e0bced2c7eb6873dbd63e",
  payload: {
    guardianGovernance:
      "feegg-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
        "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
      id: "TestCoin",
    },
    feeRecipient:
      "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
    genesisGuardianSetIndex: "0",
  },
} as const;

/** The EmitterRegistry of the same core */
export const FEE_SANDBOX_EMITTER_REGISTRY = {
  role: "EmitterRegistry",
  templateId:
    "1c9e2ffadec1637c8f908688643948a71527a58c00a41964fb0ca650acfb0225:Wormhole.Core.State:EmitterRegistry",
  contractId:
    "00ea4bac1dd22c8562dce11bc867aa63ad8c1a76bacf57d35b69c8caa72c26ffa9ca1212209a59470c390da3abc37749a1424ccdf07be888b4eb5667d1f5f4339da93aca3a",
  createdEventBlob:
    "CgMyLjESmAQKRQDqS6wd0iyFYtzhG8hnqmOtjBp2us9X01tpyMqnLCb/qcoSEiCaWUcMOQ2jq8N3SaFCTM3we+iItOtWZ9H19DOdqTrKOhINd29ybWhvbGUtY29yZRpqCkAxYzllMmZmYWRlYzE2MzdjOGY5MDg2ODg2NDM5NDhhNzE1MjdhNThjMDBhNDE5NjRmYjBjYTY1MGFjZmIwMjI1EghXb3JtaG9sZRIEQ29yZRIFU3RhdGUaD0VtaXR0ZXJSZWdpc3RyeSLIAWrFAQpYClY6VGZlZWdnLW14ajhqYWJ6OjoxMjIwYTgzNTEzNWY3YzQwYmJlMDY2MDgzNzA4NWMxMDUyOThlZDUwNzBlMjE1MDkyZGZlNWY2NDY0ZTdlN2I3Y2E5NwpdCls6WWluc3RydW1lbnQtbXhqOGphYno6OjEyMjBhODM1MTM1ZjdjNDBiYmUwNjYwODM3MDg1YzEwNTI5OGVkNTA3MGUyMTUwOTJkZmU1ZjY0NjRlN2U3YjdjYTk3CgQKAhgCCgQKAhgAKlRmZWVnZy1teGo4amFiejo6MTIyMGE4MzUxMzVmN2M0MGJiZTA2NjA4MzcwODVjMTA1Mjk4ZWQ1MDcwZTIxNTA5MmRmZTVmNjQ2NGU3ZTdiN2NhOTc5JAbIrF5iBgBCKgomCiQIARIg+BO1BegyQ2l1wdgzkofMiEA4UpWiiFow0PjWiQXia38QHg==",
  synchronizerId:
    "synchronizer-1::12208bc2144025c9f0781f36b843d7f8de007d0e7202328e0bced2c7eb6873dbd63e",
  payload: {
    guardianGovernance:
      "feegg-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
    onboardingFeeAdmin:
      "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
    registrationFee: "1",
    nextId: "0",
  },
} as const;

/**
 * The active-contracts response for the Allocation interface with its view, read as the
 * publisher at about 17:03:59 UTC: seven MockAllocations that the publisher funds. Four have
 * expired (0, 6 and 7 units to the fee recipient, 1 unit to another receiver). Three settle one
 * hour later: 8 units and 7 units to the fee recipient, and 7 units to another receiver.
 */
export const FEE_SANDBOX_ALLOCATION_ACTIVE_CONTRACTS = [
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 54,
          nodeId: 0,
          contractId:
            "00dea56f57a7457387f44f0aca0185014b43b732ef7aa511cf3dc2f444dc13d9f7ca121220c54823eda12e125873f642ce8601f0a7308a4ee87d459de80cbf26a21f405653",
          templateId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-11T17:03:47.431Z",
                allocateBefore: "2026-12-11T17:03:47.431Z",
                settleBefore: "2026-12-11T17:03:47.431Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                receiver:
                  "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                amount: "0.0000000000",
                instrumentId: {
                  admin:
                    "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-11T17:03:47.431Z",
                    allocateBefore: "2026-12-11T17:03:47.431Z",
                    settleBefore: "2026-12-11T17:03:47.431Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    receiver:
                      "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    amount: "0.0000000000",
                    instrumentId: {
                      admin:
                        "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
            },
          ],
          witnessParties: [
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          signatories: [
            "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          observers: [
            "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          createdAt: "2026-12-11T17:03:47.449587Z",
          packageName: "wormhole-core-test",
          representativePackageId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::12208bc2144025c9f0781f36b843d7f8de007d0e7202328e0bced2c7eb6873dbd63e",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIERIEFbHc9g==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 97,
          nodeId: 0,
          contractId:
            "00a520b95f617e47a4e707e82ce42c7f2c8cbd23881ab3418776bf42a3d10cc630ca12122015a2477d725b390217e61b738d0a38a70bcaf6f37506fd4d55dc5cb5cb499cc1",
          templateId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-11T17:03:54.631Z",
                allocateBefore: "2026-12-11T17:03:54.631Z",
                settleBefore: "2026-12-11T17:03:54.631Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                receiver:
                  "roguefee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                amount: "0.0000000001",
                instrumentId: {
                  admin:
                    "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-11T17:03:54.631Z",
                    allocateBefore: "2026-12-11T17:03:54.631Z",
                    settleBefore: "2026-12-11T17:03:54.631Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    receiver:
                      "roguefee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    amount: "0.0000000001",
                    instrumentId: {
                      admin:
                        "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
            },
          ],
          witnessParties: [
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          signatories: [
            "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          observers: [
            "roguefee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          createdAt: "2026-12-11T17:03:54.638730Z",
          packageName: "wormhole-core-test",
          representativePackageId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::12208bc2144025c9f0781f36b843d7f8de007d0e7202328e0bced2c7eb6873dbd63e",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIQxIEFbHc9g==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 124,
          nodeId: 0,
          contractId:
            "00fbd69bc18805276a411e349b1b7405138bd0fd8edb6043cbe7e9dfb1f01cce50ca12122060bef1fb8d3f9d5655ed05223d10bbbf3a75378e83a817f51501cbb18dde31b3",
          templateId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-11T17:03:57.827Z",
                allocateBefore: "2026-12-11T17:03:57.827Z",
                settleBefore: "2026-12-11T17:03:57.827Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                receiver:
                  "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                amount: "0.0000000006",
                instrumentId: {
                  admin:
                    "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-11T17:03:57.827Z",
                    allocateBefore: "2026-12-11T17:03:57.827Z",
                    settleBefore: "2026-12-11T17:03:57.827Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    receiver:
                      "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    amount: "0.0000000006",
                    instrumentId: {
                      admin:
                        "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
            },
          ],
          witnessParties: [
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          signatories: [
            "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          observers: [
            "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          createdAt: "2026-12-11T17:03:57.835284Z",
          packageName: "wormhole-core-test",
          representativePackageId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::12208bc2144025c9f0781f36b843d7f8de007d0e7202328e0bced2c7eb6873dbd63e",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIZhIEFbHc9g==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 127,
          nodeId: 0,
          contractId:
            "005e1f0088bb40332af59c7755d93d1091c976e6a883c341adcddec2726430c336ca1212203c5b243da8dca53cdebb10f0fb7dc8e2453f620bc35503db241324dd8b5ea0d7",
          templateId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-11T17:03:58.207Z",
                allocateBefore: "2026-12-11T17:03:58.207Z",
                settleBefore: "2026-12-11T17:03:58.207Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                receiver:
                  "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                amount: "0.0000000007",
                instrumentId: {
                  admin:
                    "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-11T17:03:58.207Z",
                    allocateBefore: "2026-12-11T17:03:58.207Z",
                    settleBefore: "2026-12-11T17:03:58.207Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    receiver:
                      "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    amount: "0.0000000007",
                    instrumentId: {
                      admin:
                        "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
            },
          ],
          witnessParties: [
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          signatories: [
            "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          observers: [
            "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          createdAt: "2026-12-11T17:03:58.212868Z",
          packageName: "wormhole-core-test",
          representativePackageId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::12208bc2144025c9f0781f36b843d7f8de007d0e7202328e0bced2c7eb6873dbd63e",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIZxIEFbHc9g==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 130,
          nodeId: 0,
          contractId:
            "00d82bd36649db940e3482f5c0c4971f1cfcb7f11bfc6a1f0aebb8bf523c51df4bca1212203ed7cb00c0ba06bc4cfdb4f041f107ca71b6017c7948afa1011ff425cec53f78",
          templateId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-11T17:03:58.539Z",
                allocateBefore: "2026-12-11T17:03:58.539Z",
                settleBefore: "2026-12-11T18:03:58.539Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                receiver:
                  "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                amount: "0.0000000008",
                instrumentId: {
                  admin:
                    "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-11T17:03:58.539Z",
                    allocateBefore: "2026-12-11T17:03:58.539Z",
                    settleBefore: "2026-12-11T18:03:58.539Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    receiver:
                      "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    amount: "0.0000000008",
                    instrumentId: {
                      admin:
                        "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
            },
          ],
          witnessParties: [
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          signatories: [
            "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          observers: [
            "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          createdAt: "2026-12-11T17:03:58.546235Z",
          packageName: "wormhole-core-test",
          representativePackageId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::12208bc2144025c9f0781f36b843d7f8de007d0e7202328e0bced2c7eb6873dbd63e",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIaBIEFbHc9g==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 133,
          nodeId: 0,
          contractId:
            "003d664977e5cb5710de3bf902fe7c5029013a98f75cbedd88ad22c9d2e8f0558fca121220adf396d5aca11ff21ed351ca69cb325290234e845d3391860c1b580944f7203c",
          templateId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-11T17:03:58.911Z",
                allocateBefore: "2026-12-11T17:03:58.911Z",
                settleBefore: "2026-12-11T18:03:58.911Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                receiver:
                  "roguefee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                amount: "0.0000000007",
                instrumentId: {
                  admin:
                    "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-11T17:03:58.911Z",
                    allocateBefore: "2026-12-11T17:03:58.911Z",
                    settleBefore: "2026-12-11T18:03:58.911Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    receiver:
                      "roguefee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    amount: "0.0000000007",
                    instrumentId: {
                      admin:
                        "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
            },
          ],
          witnessParties: [
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          signatories: [
            "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          observers: [
            "roguefee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          createdAt: "2026-12-11T17:03:58.916820Z",
          packageName: "wormhole-core-test",
          representativePackageId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::12208bc2144025c9f0781f36b843d7f8de007d0e7202328e0bced2c7eb6873dbd63e",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIaRIEFbHc9g==",
  },
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 136,
          nodeId: 0,
          contractId:
            "00ac5baefa6c46d3aa393a7fd4d57a7434d83dcdcbdedde3c5c8b304b064dc18b6ca121220b08571efdd9a0ef2265ea563d67dedcaf0788bb6534858a0578329786ad4d112",
          templateId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8:Test.MockToken:MockAllocation",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            admin:
              "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            allocation: {
              settlement: {
                executor:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                settlementRef: {
                  id: "wormhole-fee",
                },
                requestedAt: "2026-12-11T17:03:59.281Z",
                allocateBefore: "2026-12-11T17:03:59.281Z",
                settleBefore: "2026-12-11T18:03:59.281Z",
                meta: {
                  values: {},
                },
              },
              transferLegId: "fee",
              transferLeg: {
                sender:
                  "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                receiver:
                  "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                amount: "0.0000000007",
                instrumentId: {
                  admin:
                    "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    settlementRef: {
                      id: "wormhole-fee",
                    },
                    requestedAt: "2026-12-11T17:03:59.281Z",
                    allocateBefore: "2026-12-11T17:03:59.281Z",
                    settleBefore: "2026-12-11T18:03:59.281Z",
                    meta: {
                      values: {},
                    },
                  },
                  transferLegId: "fee",
                  transferLeg: {
                    sender:
                      "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    receiver:
                      "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
                    amount: "0.0000000007",
                    instrumentId: {
                      admin:
                        "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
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
                "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
            },
          ],
          witnessParties: [
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          signatories: [
            "instrument-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
            "publisher-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          observers: [
            "fee-mxj8jabz::1220a835135f7c40bbe0660837085c105298ed5070e215092dfe5f6464e7e7b7ca97",
          ],
          createdAt: "2026-12-11T17:03:59.286204Z",
          packageName: "wormhole-core-test",
          representativePackageId:
            "c2d7b3b737e2cb6a0fec482446fa779406c6bda274344fff1c3b784baf7431a8",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::12208bc2144025c9f0781f36b843d7f8de007d0e7202328e0bced2c7eb6873dbd63e",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIahIEFbHc9g==",
  },
] as const;
