// Responses recorded from a Canton 3.7.3 sandbox (dpm sandbox, JSON Ledger API) by the opt-in
// integration test of the core protocol (protocols/core/__tests__/integration/sandbox.test.ts,
// CANTON_FIXTURE_OUT), with wormhole-core-bridge 0.15.0 (package eac4e362). Recorded 2026-12-17.
// The parties are throwaway sandbox parties; the guardian key is a test key.

/** The guardianGovernance party of the recorded core */
export const SANDBOX_GG =
  "gg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1";
/** The fee recipient (feeCustody), the second CoreState signatory */
export const SANDBOX_FEE =
  "fee-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1";
/** The publisher: owner of the recorded Emitter, not a CoreState stakeholder */
export const SANDBOX_PUBLISHER =
  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1";
/** The one guardian of set 0 */
export const SANDBOX_GUARDIAN_ADDRESS = "befa429d57cd18b7f8a4d91a2da9ab4af05d0fbe";

/** The CoreState as AcsDisclosureSource returned it, read as guardianGovernance */
export const SANDBOX_CORE_STATE = {
  role: "CoreState",
  templateId:
    "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07:Wormhole.Core.State:CoreState",
  contractId:
    "00324b538cdc160bc674313a1f28a3cd3fc97be50aec0616d2ce970a7c9f1dfeacca1212205cbe2a7547ac37e1aa688faf8709f693591bcb9111ca1ed12d5061726a47718f",
  createdEventBlob:
    "CgMyLjES2AgKRQAyS1OM3BYLxnQxOh8oo80/yXvlCuwGFtLOlwp8nx3+rMoSEiBcvip1R6w34apoj6+HCfaTWRvLkRHKHtEtUGFyakdxjxIUd29ybWhvbGUtY29yZS1icmlkZ2UaZApAZWFjNGUzNjIwYjZmMzM5YmQzZDBmZTkxNzI5YjM5ZDQzNDc1MmIwOGUyYWYxYzNhNWIxM2FmYTA0ZjFmZmYwNxIIV29ybWhvbGUSBENvcmUSBVN0YXRlGglDb3JlU3RhdGUitgVqswUKVQpTOlFnZy1teHJ6aHlicDo6MTIyMDA5YmU4YTU2OTQ3NWYzMWE0NzVhNGRlMmY3NGI1N2RkZWY1NmRmMjhkODQ2MzhmZjY5MmYzMmM1YWM0ZDA4ZDEKBQoDGJYBCgQKAhgCClgKVnJUCg5FbWl0dGVyQWRkcmVzcxJCQkAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDAwMDA0CgQKAhgACo8CCowCYokCCoYCCgIYABL/AWr8AQr5AQr2AVrzAQrwAWrtAQpBCj9yPQoPR3VhcmRpYW5BZGRyZXNzEipCKGJlZmE0MjlkNTdjZDE4YjdmOGE0ZDkxYTJkYTlhYjRhZjA1ZDBmYmUKpwEKpAFSoQEKngFymwEKEUd1YXJkaWFuUHVibGljS2V5EoUBQoIBMDRkNGE0NjI5OTc5ZjBjOWZhMGYwYmI1NGVkZjMzZjg3YzhjNWExZjQyYzAzNTBhMzBkNjhmN2U5NjcwMjNlMzRlNDk1YThlYmY1MTAxMDM2ZDBmZDY2ZTNiMGE4YzdjNjFiNjVmY2VlYWY0ODdhYjNjZDFiNWI3YjUwYmViNzk3MAoECgIYAAoECgJSAApxCm9qbQpdCls6WWluc3RydW1lbnQtbXhyemh5YnA6OjEyMjAwOWJlOGE1Njk0NzVmMzFhNDc1YTRkZTJmNzRiNTdkZGVmNTZkZjI4ZDg0NjM4ZmY2OTJmMzJjNWFjNGQwOGQxCgwKCkIIVGVzdENvaW4KVgpUOlJmZWUtbXhyemh5YnA6OjEyMjAwOWJlOGE1Njk0NzVmMzFhNDc1YTRkZTJmNzRiNTdkZGVmNTZkZjI4ZDg0NjM4ZmY2OTJmMzJjNWFjNGQwOGQxCgQKAhgAKlJmZWUtbXhyemh5YnA6OjEyMjAwOWJlOGE1Njk0NzVmMzFhNDc1YTRkZTJmNzRiNTdkZGVmNTZkZjI4ZDg0NjM4ZmY2OTJmMzJjNWFjNGQwOGQxKlFnZy1teHJ6aHlicDo6MTIyMDA5YmU4YTU2OTQ3NWYzMWE0NzVhNGRlMmY3NGI1N2RkZWY1NmRmMjhkODQ2MzhmZjY5MmYzMmM1YWM0ZDA4ZDE5pnim2NliBgBCKgomCiQIARIgnd4vZ2RP7IbWQk7jt9KBJFCPvZed/TyMfHaT11sxIhsQHg==",
  synchronizerId:
    "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
  payload: {
    guardianGovernance:
      "gg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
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
    messageFee: "0",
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

/** The EmitterRegistry as AcsDisclosureSource returned it, read as guardianGovernance */
export const SANDBOX_EMITTER_REGISTRY = {
  role: "EmitterRegistry",
  templateId:
    "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07:Wormhole.Core.State:EmitterRegistry",
  contractId:
    "00ae0aef43d4aef30699a2ddfd6a87bb3dc357ef3cff357cf39b7c4b9a382384caca121220c669a360c85fa075eaa8487d7361306fb85c35c4ea061d7ea371ad793bb6df11",
  createdEventBlob:
    "CgMyLjESmQQKRQCuCu9D1K7zBpmi3f1qh7s9w1fvPP81fPObfEuaOCOEysoSEiDGaaNgyF+gdeqoSH1zYTBvuFw1xOoGHX6jca15O7bfERIUd29ybWhvbGUtY29yZS1icmlkZ2UaagpAZWFjNGUzNjIwYjZmMzM5YmQzZDBmZTkxNzI5YjM5ZDQzNDc1MmIwOGUyYWYxYzNhNWIxM2FmYTA0ZjFmZmYwNxIIV29ybWhvbGUSBENvcmUSBVN0YXRlGg9FbWl0dGVyUmVnaXN0cnkixQFqwgEKVQpTOlFnZy1teHJ6aHlicDo6MTIyMDA5YmU4YTU2OTQ3NWYzMWE0NzVhNGRlMmY3NGI1N2RkZWY1NmRmMjhkODQ2MzhmZjY5MmYzMmM1YWM0ZDA4ZDEKXQpbOllpbnN0cnVtZW50LW14cnpoeWJwOjoxMjIwMDliZThhNTY5NDc1ZjMxYTQ3NWE0ZGUyZjc0YjU3ZGRlZjU2ZGYyOGQ4NDYzOGZmNjkyZjMyYzVhYzRkMDhkMQoECgIYAgoECgIYACpRZ2ctbXhyemh5YnA6OjEyMjAwOWJlOGE1Njk0NzVmMzFhNDc1YTRkZTJmNzRiNTdkZGVmNTZkZjI4ZDg0NjM4ZmY2OTJmMzJjNWFjNGQwOGQxOXj/q9jZYgYAQioKJgokCAESIB8TMMzEDqKh5KkFbFnrodnDIcpARATr73PlfjxUCOZAEB4=",
  synchronizerId:
    "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
  payload: {
    guardianGovernance:
      "gg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
    onboardingFeeAdmin:
      "instrument-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
    registrationFee: "1",
    nextId: "0",
  },
} as const;

/** POST /v2/state/active-contracts for the publisher, template filter #wormhole-core-bridge:...:Emitter */
export const SANDBOX_EMITTER_ACTIVE_CONTRACTS = [
  {
    workflowId: "",
    contractEntry: {
      JsActiveContract: {
        createdEvent: {
          offset: 108,
          nodeId: 10,
          contractId:
            "00161d6c9dfcc3bf467ff1d03edea12904f52e0fae58ef04d45102836008e3db61ca1212205a64d156cce1b7850f8a13eeadb50a7f776f3cf4275c147f56fb126e0806a915",
          templateId:
            "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07:Wormhole.Core.State:Emitter",
          contractKey: null,
          contractKeyHash: "",
          createArgument: {
            guardianGovernance:
              "gg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            owner:
              "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            emitterId: "0",
            emitterAddress: {
              tag: "EmitterAddress",
              value: "5ce7899d8f8f313bce5bf5f8a6e808936f96bc2d07b4587303280a28efe936c3",
            },
            sequence: "0",
          },
          createdEventBlob: "",
          interfaceViews: [],
          witnessParties: [
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          signatories: [
            "gg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
            "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
          ],
          observers: [],
          createdAt: "2026-12-17T20:00:45.267652Z",
          packageName: "wormhole-core-bridge",
          representativePackageId:
            "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07",
          acsDelta: true,
        },
        synchronizerId:
          "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
        reassignmentCounter: 0,
      },
    },
    streamContinuationToken: "CgIIKxIExn7PMQ==",
  },
];

/** POST /v2/updates/update-by-id of a publish (ledger effects, read as the publisher) */
export const SANDBOX_PUBLISH_UPDATE = {
  update: {
    Transaction: {
      value: {
        updateId: "1220515b9d6017f977707c086a82a804fdeb66a6bf5cf22d5aaffcd3f322bd9d29dc",
        commandId: "wormhole-sdk-b5980807eeb92fc327036c96448598706e298ec63b5855a0fc3d73bde111329c",
        workflowId: "",
        effectiveAt: "2026-12-17T20:00:46.024469Z",
        events: [
          {
            ExercisedEvent: {
              offset: 111,
              nodeId: 0,
              contractId:
                "00161d6c9dfcc3bf467ff1d03edea12904f52e0fae58ef04d45102836008e3db61ca1212205a64d156cce1b7850f8a13eeadb50a7f776f3cf4275c147f56fb126e0806a915",
              templateId:
                "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07:Wormhole.Core.State:Emitter",
              interfaceId: null,
              choice: "PublishMessage",
              choiceArgument: {
                nonce: "7",
                payload: {
                  tag: "MessagePayload",
                  value: "63616e746f6e2073646b20696e746567726174696f6e",
                },
                consistencyLevel: "1",
                coreStateCid:
                  "00324b538cdc160bc674313a1f28a3cd3fc97be50aec0616d2ce970a7c9f1dfeacca1212205cbe2a7547ac37e1aa688faf8709f693591bcb9111ca1ed12d5061726a47718f",
                payer:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              },
              actingParties: [
                "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              ],
              consuming: true,
              witnessParties: [
                "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              ],
              lastDescendantNodeId: 3,
              exerciseResult: {
                _1: "007782374c1cca7c9fa2a60ed00a49c10d04ae27acad3aa9f2e00279a53423dcaeca1212208961aa501689fbf02637337f92d9fdd0c782dd4cf70195cea7f44d5bc522e647",
                _2: {
                  registrar:
                    "gg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                  owner:
                    "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                  emitterId: "0",
                  sequence: "0",
                  nonce: "7",
                  consistencyLevel: "1",
                  payload: {
                    tag: "MessagePayload",
                    value: "63616e746f6e2073646b20696e746567726174696f6e",
                  },
                },
              },
              packageName: "wormhole-core-bridge",
              implementedInterfaces: [],
              acsDelta: true,
            },
          },
          {
            ExercisedEvent: {
              offset: 111,
              nodeId: 1,
              contractId:
                "00324b538cdc160bc674313a1f28a3cd3fc97be50aec0616d2ce970a7c9f1dfeacca1212205cbe2a7547ac37e1aa688faf8709f693591bcb9111ca1ed12d5061726a47718f",
              templateId:
                "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07:Wormhole.Core.State:CoreState",
              interfaceId: null,
              choice: "GetGuardianGovernance",
              choiceArgument: {
                reader:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              },
              actingParties: [
                "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              ],
              consuming: false,
              witnessParties: [
                "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              ],
              lastDescendantNodeId: 1,
              exerciseResult:
                "gg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              packageName: "wormhole-core-bridge",
              implementedInterfaces: [],
              acsDelta: false,
            },
          },
          {
            ExercisedEvent: {
              offset: 111,
              nodeId: 2,
              contractId:
                "00324b538cdc160bc674313a1f28a3cd3fc97be50aec0616d2ce970a7c9f1dfeacca1212205cbe2a7547ac37e1aa688faf8709f693591bcb9111ca1ed12d5061726a47718f",
              templateId:
                "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07:Wormhole.Core.State:CoreState",
              interfaceId: null,
              choice: "ChargeMessageFee",
              choiceArgument: {
                payer:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              },
              actingParties: [
                "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              ],
              consuming: false,
              witnessParties: [
                "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              ],
              lastDescendantNodeId: 2,
              exerciseResult:
                "gg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              packageName: "wormhole-core-bridge",
              implementedInterfaces: [],
              acsDelta: false,
            },
          },
          {
            CreatedEvent: {
              offset: 111,
              nodeId: 3,
              contractId:
                "007782374c1cca7c9fa2a60ed00a49c10d04ae27acad3aa9f2e00279a53423dcaeca1212208961aa501689fbf02637337f92d9fdd0c782dd4cf70195cea7f44d5bc522e647",
              templateId:
                "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07:Wormhole.Core.State:Emitter",
              contractKey: null,
              contractKeyHash: "",
              createArgument: {
                guardianGovernance:
                  "gg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                owner:
                  "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                emitterId: "0",
                emitterAddress: {
                  tag: "EmitterAddress",
                  value: "5ce7899d8f8f313bce5bf5f8a6e808936f96bc2d07b4587303280a28efe936c3",
                },
                sequence: "1",
              },
              createdEventBlob: "",
              interfaceViews: [],
              witnessParties: [
                "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              ],
              signatories: [
                "gg-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
                "publisher-mxrzhybp::122009be8a569475f31a475a4de2f74b57ddef56df28d84638ff692f32c5ac4d08d1",
              ],
              observers: [],
              createdAt: "2026-12-17T20:00:46.024469Z",
              packageName: "wormhole-core-bridge",
              representativePackageId:
                "eac4e3620b6f339bd3d0fe91729b39d434752b08e2af1c3a5b13afa04f1fff07",
              acsDelta: true,
            },
          },
        ],
        offset: 111,
        synchronizerId:
          "synchronizer-1::122094c4abe857a2d2c8ed3de7c151db4e9b107d8617a891d50132b3b1ff14142375",
        traceContext: {
          traceparent: "00-48c1b17ea21ba8fb7d79bf94345d782f-ec65c5d831c02fc6-03",
          tracestate: null,
        },
        recordTime: "2026-12-17T20:00:46.042906Z",
        externalTransactionHash: null,
        paidTrafficCost: 0,
        transactionHash: null,
      },
    },
  },
};
