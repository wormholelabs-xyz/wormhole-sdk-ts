import {
  CantonTokenRegistry,
  REGISTRY_ROUTES,
  TokenRegistryError,
  checkRegistryDisclosures,
  checkRegistryFactory,
} from "../../src/registry.js";
import { REGISTRY_DISCLOSED_CONTRACTS_MAX } from "../../src/constants.js";
import { mockRegistryContract } from "../mocks/blob.js";
import { mockFetch } from "../mocks/ledger.js";

const ADMIN = `dso::1220${"aa".repeat(32)}`;
const ROGUE = `rogue::1220${"cc".repeat(32)}`;
const SYNCHRONIZER = "global-domain::1220aa";
const PACKAGE = "cd".repeat(32);
const cid = (n: number) => `00${n.toString(16).padStart(64, "0")}`;

const factoryContract = (signatories = [ADMIN]) =>
  mockRegistryContract(
    { contractId: cid(1), templateId: `${PACKAGE}:Registry.Rules:Factory`, signatories },
    SYNCHRONIZER,
  );
const rulesContract = () =>
  mockRegistryContract(
    { contractId: cid(2), templateId: `${PACKAGE}:Registry.Rules:Rules`, signatories: [ADMIN] },
    SYNCHRONIZER,
  );
const context = (disclosedContracts: unknown[] = [factoryContract(), rulesContract()]) => ({
  choiceContextData: { values: { rules: { tag: "AV_ContractId", value: cid(2) } } },
  disclosedContracts,
});

function registryWith(replies: Parameters<typeof mockFetch>[0]) {
  const { fetchFunction, requests } = mockFetch(replies);
  return {
    registry: new CantonTokenRegistry({ baseUrl: "https://scan.test/base/", fetch: fetchFunction }),
    requests,
  };
}

describe("CantonTokenRegistry", () => {
  it("accepts only an http or https URL without a query", () => {
    expect(() => new CantonTokenRegistry({ baseUrl: "ftp://scan.test" })).toThrow(
      /must be http or https/,
    );
    expect(() => new CantonTokenRegistry({ baseUrl: "https://scan.test/?a=1" })).toThrow(
      /must not have a query/,
    );
  });

  it("reads the allocation factory and drops the debug fields", async () => {
    const route = `/base${REGISTRY_ROUTES.allocationFactory}`;
    const { registry, requests } = registryWith({
      [route]: [
        {
          json: {
            factoryId: cid(1),
            choiceContext: context([
              { ...factoryContract(), debugPackageName: "x", debugPayload: { a: 1 } },
              rulesContract(),
            ]),
          },
        },
      ],
    });
    const factory = await registry.allocationFactory({ expectedAdmin: ADMIN });
    expect(factory.factoryId).toBe(cid(1));
    expect(factory.choiceContext.choiceContextData).toEqual(context().choiceContextData);
    expect(factory.choiceContext.disclosedContracts).toEqual([factoryContract(), rulesContract()]);
    expect(requests[0]).toMatchObject({
      method: "POST",
      path: route,
      body: { choiceArguments: { expectedAdmin: ADMIN }, excludeDebugFields: true },
    });
    expect(requests[0]!.headers["Authorization"]).toBeUndefined();
  });

  it("reads the transfer factory with its transfer kind", async () => {
    const route = `/base${REGISTRY_ROUTES.transferFactory}`;
    const reply = { factoryId: cid(1), choiceContext: context() };
    const { registry } = registryWith({
      [route]: [{ json: { ...reply, transferKind: "direct" } }, { json: reply }],
    });
    expect((await registry.transferFactory({})).transferKind).toBe("direct");
    await expect(registry.transferFactory({})).rejects.toThrow(/no known transferKind/);
  });

  it("reads the contexts of an allocation", async () => {
    const execute = `/base${REGISTRY_ROUTES.allocationExecuteTransferContext(cid(7))}`;
    const withdraw = `/base${REGISTRY_ROUTES.allocationWithdrawContext(cid(7))}`;
    const { registry, requests } = registryWith({
      [execute]: [{ json: context([rulesContract()]) }],
      [withdraw]: [{ json: context([]) }],
    });
    expect(await registry.allocationExecuteTransferContext(cid(7))).toEqual(
      context([rulesContract()]),
    );
    expect((await registry.allocationWithdrawContext(cid(7))).disclosedContracts).toEqual([]);
    expect(requests.map((request) => request.body)).toEqual([
      { excludeDebugFields: true },
      { excludeDebugFields: true },
    ]);
    await expect(registry.allocationExecuteTransferContext("not-a-cid")).rejects.toThrow(
      /contract id/i,
    );
  });

  it("reports a refusal with its status", async () => {
    const execute = `/base${REGISTRY_ROUTES.allocationExecuteTransferContext(cid(7))}`;
    const { registry } = registryWith({
      [execute]: [{ status: 404, json: { error: "allocation not found" } }],
    });
    const error = await registry.allocationExecuteTransferContext(cid(7)).catch((err) => err);
    expect(error).toBeInstanceOf(TokenRegistryError);
    expect(error.status).toBe(404);
    expect(error.message).toMatch(/answered HTTP 404: .*allocation not found/);
  });

  it("refuses a malformed answer", async () => {
    const route = `/base${REGISTRY_ROUTES.allocationFactory}`;
    const tooMany = Array.from({ length: REGISTRY_DISCLOSED_CONTRACTS_MAX + 1 }, rulesContract);
    const { registry } = registryWith({
      [route]: [
        { json: { choiceContext: context() } },
        { json: { factoryId: "nope", choiceContext: context() } },
        { json: { factoryId: cid(1) } },
        { json: { factoryId: cid(1), choiceContext: { disclosedContracts: [] } } },
        { json: { factoryId: cid(1), choiceContext: context(tooMany) } },
        { json: { factoryId: cid(1), choiceContext: context([{ contractId: cid(2) }]) } },
        {
          json: {
            factoryId: cid(1),
            choiceContext: context([{ ...rulesContract(), createdEventBlob: "not base64!" }]),
          },
        },
        { text: "<html>" },
      ],
    });
    await expect(registry.allocationFactory({})).rejects.toThrow(/no factoryId/);
    await expect(registry.allocationFactory({})).rejects.toThrow(/contract id/i);
    await expect(registry.allocationFactory({})).rejects.toThrow(/no choice context/);
    await expect(registry.allocationFactory({})).rejects.toThrow(/without values/);
    await expect(registry.allocationFactory({})).rejects.toThrow(/expected at most 32/);
    await expect(registry.allocationFactory({})).rejects.toThrow(/malformed disclosed contract/);
    await expect(registry.allocationFactory({})).rejects.toThrow(/not base64/);
    await expect(registry.allocationFactory({})).rejects.toThrow(/no factoryId/);
  });
});

describe("checkRegistryFactory", () => {
  const factory = (disclosedContracts: ReturnType<typeof factoryContract>[]) => ({
    factoryId: cid(1),
    choiceContext: { choiceContextData: { values: {} }, disclosedContracts },
  });

  it("accepts a disclosed factory that the instrument admin signs", () => {
    expect(checkRegistryFactory(factory([rulesContract(), factoryContract()]), ADMIN)).toEqual(
      factoryContract(),
    );
    expect(checkRegistryFactory(factory([factoryContract([ADMIN, ROGUE])]), ADMIN).contractId).toBe(
      cid(1),
    );
  });

  it("refuses a factory that is not disclosed or not signed by the admin", () => {
    expect(() => checkRegistryFactory(factory([rulesContract()]), ADMIN)).toThrow(
      /did not disclose its factory/,
    );
    expect(() => checkRegistryFactory(factory([factoryContract([ROGUE])]), ADMIN)).toThrow(
      /is not signed by the instrument admin/,
    );
    expect(() => checkRegistryFactory(factory([factoryContract()]), "not a party")).toThrow(
      /party id/i,
    );
  });

  it("refuses a disclosed contract whose blob is of another contract or template", () => {
    const otherBlob = { ...factoryContract(), createdEventBlob: rulesContract().createdEventBlob };
    expect(() => checkRegistryFactory(factory([otherBlob]), ADMIN)).toThrow(/with the blob of/);
    const otherTemplate = { ...rulesContract(), templateId: `${PACKAGE}:Registry.Rules:Other` };
    expect(() => checkRegistryDisclosures([otherTemplate])).toThrow(/but its blob has template/);
    expect(() => checkRegistryDisclosures([rulesContract(), rulesContract()])).toThrow(/twice/);
    expect(() =>
      checkRegistryDisclosures([{ ...rulesContract(), createdEventBlob: "AAAA" }]),
    ).toThrow(/created event blob/);
  });
});
