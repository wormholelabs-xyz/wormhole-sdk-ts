import { Wormhole, nativeChainIds } from "@wormhole-foundation/sdk-connect";
import { CantonAddress } from "../../src/address.js";
import {
  CORE_PACKAGE_ID,
  cantonCoinInstruments,
  cantonGlobalSynchronizerId,
  corePackageIds,
} from "../../src/constants.js";
import { CantonLedgerClient } from "../../src/ledger.js";
import { CantonPlatform } from "../../src/platform.js";
import { activeContractEntry, mockFetch, mockLedger } from "../mocks/ledger.js";

const OWNER = `alice::1220${"ab".repeat(32)}`;
const MAINNET_DSO = "DSO::1220b1431ef217342db44d516bb9befde802be7d8899637d290895fa58880f19accc";
const TESTNET_DSO = "DSO::1220f22a8b8f2d813c25b9a684dc4dd52b532a0174d8e73a13cdf2baabfff7518337";
const MAINNET_SYNCHRONIZER =
  "global-domain::1220b1431ef217342db44d516bb9befde802be7d8899637d290895fa58880f19accc";
const TESTNET_SYNCHRONIZER =
  "global-domain::1220f22a8b8f2d813c25b9a684dc4dd52b532a0174d8e73a13cdf2baabfff7518337";
const cid = (n: number) => `00${n.toString(16).padStart(64, "0")}`;

function holdingsReply(holdings: { admin: string; id: string; amount: string; lock?: unknown }[]) {
  return {
    "/v2/state/ledger-end": [{ json: { offset: 3 } }],
    "/v2/state/active-contracts": [
      {
        json: holdings.map((holding, index) =>
          activeContractEntry({
            contractId: cid(index + 1),
            templateId: `${"34".repeat(32)}:Splice.Amulet:Amulet`,
            interfaceViews: [
              {
                interfaceId: `${"12".repeat(32)}:Splice.Api.Token.HoldingV1:Holding`,
                viewValue: {
                  owner: OWNER,
                  instrumentId: { admin: holding.admin, id: holding.id },
                  amount: holding.amount,
                  lock: holding.lock ?? null,
                },
              },
            ],
          }),
        ),
      },
    ],
  };
}

describe("Canton Coin, the native token", () => {
  it("has the Amulet instrument of the DSO party on Mainnet and Testnet only", () => {
    expect(cantonCoinInstruments).toEqual({
      Mainnet: `${MAINNET_DSO}/Amulet`,
      Testnet: `${TESTNET_DSO}/Amulet`,
    });
    for (const instrument of Object.values(cantonCoinInstruments))
      expect(new CantonAddress(instrument).toInstrument().id).toBe("Amulet");
  });

  it("has a DSO party in the namespace of the global synchronizer of its network", () => {
    for (const network of ["Mainnet", "Testnet"] as const) {
      const dsoNamespace = cantonCoinInstruments[network]!.split("/")[0]!.split("::")[1];
      const synchronizerNamespace = cantonGlobalSynchronizerId(network).split("::")[1];
      expect(dsoNamespace).toBe(synchronizerNamespace);
    }
  });

  it.each(["Mainnet", "Testnet", "Devnet"] as const)("has the native token id on %s", (network) => {
    const native = CantonPlatform.nativeTokenId(network, "Canton");
    expect(native).toEqual(Wormhole.tokenId("Canton", "native"));
    expect(CantonPlatform.isNativeTokenId(network, "Canton", native)).toBe(true);
    expect(
      CantonPlatform.isNativeTokenId(
        network,
        "Canton",
        Wormhole.tokenId("Canton", `${MAINNET_DSO}/Amulet`),
      ),
    ).toBe(false);
  });

  it("reads the unlocked Amulet holdings as the native balance on Mainnet", async () => {
    const { ledger } = mockLedger(
      holdingsReply([
        { admin: MAINNET_DSO, id: "Amulet", amount: "2.5" },
        { admin: MAINNET_DSO, id: "Amulet", amount: "0.0000000001" },
        { admin: MAINNET_DSO, id: "Amulet", amount: "50.0", lock: { holders: [MAINNET_DSO] } },
        { admin: TESTNET_DSO, id: "Amulet", amount: "7.0" },
        { admin: MAINNET_DSO, id: "Other", amount: "9.0" },
      ]),
    );
    expect(await CantonPlatform.getBalance("Mainnet", "Canton", ledger, OWNER, "native")).toBe(
      25_000_000_001n,
    );
  });

  it("reads the native balance of a configured instrument on Devnet", async () => {
    const localDso = `DSO::1220${"77".repeat(32)}`;
    const { fetchFunction } = mockFetch(
      holdingsReply([{ admin: localDso, id: "Amulet", amount: "1.0" }]),
    );
    const ledger = new CantonLedgerClient({
      baseUrl: "https://participant.test",
      fetch: fetchFunction,
      cantonCoinInstrument: `${localDso}/Amulet`,
    });
    expect(await CantonPlatform.getBalance("Devnet", "Canton", ledger, OWNER, "native")).toBe(
      10_000_000_000n,
    );
  });

  it("refuses the native balance on Devnet without a configured instrument", async () => {
    const { ledger } = mockLedger({});
    await expect(
      CantonPlatform.getBalance("Devnet", "Canton", ledger, OWNER, "native"),
    ).rejects.toThrow(/needs the Canton Coin instrument/);
  });

  it.each([
    ["a party", OWNER],
    ["a hex token address", "ab".repeat(32)],
    ["an empty id", `${MAINNET_DSO}/`],
  ])("refuses %s as the configured Canton Coin instrument", (_case, instrument) => {
    expect(
      () =>
        new CantonLedgerClient({
          baseUrl: "https://participant.test",
          cantonCoinInstrument: instrument,
        }),
    ).toThrow();
  });
});

describe("Canton network config", () => {
  it("has the global synchronizer of Mainnet and Testnet in the native chain ids", () => {
    expect(cantonGlobalSynchronizerId("Mainnet")).toBe(MAINNET_SYNCHRONIZER);
    expect(cantonGlobalSynchronizerId("Testnet")).toBe(TESTNET_SYNCHRONIZER);
    expect(() => cantonGlobalSynchronizerId("Devnet")).toThrow(/Devnet/);
    expect(nativeChainIds.networkChainToNativeChainId.get("Mainnet", "Canton")).toBe(
      MAINNET_SYNCHRONIZER,
    );
  });

  it.each([
    [MAINNET_SYNCHRONIZER, "Mainnet"],
    [`${MAINNET_SYNCHRONIZER}::34-0`, "Mainnet"],
    [TESTNET_SYNCHRONIZER, "Testnet"],
  ])("maps %s to %s", (synchronizerId, network) => {
    expect(CantonPlatform.chainFromChainId(synchronizerId)).toEqual([network, "Canton"]);
  });

  it("finds the network of a participant on the Mainnet synchronizer", async () => {
    const { ledger } = mockLedger({
      "/v2/state/connected-synchronizers": [
        {
          json: {
            connectedSynchronizers: [
              { synchronizerAlias: "global", synchronizerId: `${MAINNET_SYNCHRONIZER}::34-0` },
              { synchronizerAlias: "private", synchronizerId: "private::1220aa" },
            ],
          },
        },
      ],
    });
    expect(await CantonPlatform.chainFromRpc(ledger)).toEqual(["Mainnet", "Canton"]);
  });

  it("pins the wormhole-core package on Mainnet and Testnet", () => {
    expect(corePackageIds.Mainnet).toEqual({ current: CORE_PACKAGE_ID });
    expect(corePackageIds.Testnet).toEqual({ current: CORE_PACKAGE_ID });
  });

  it.each(["Mainnet", "Testnet"] as const)(
    "has no core disclosure service on %s yet",
    (network) => {
      expect(() => new CantonPlatform(network).disclosureSource()).toThrow(
        /no core disclosure service URL/,
      );
    },
  );
});
