import type { CantonWalletProvider } from "../../src/wallet.js";

export interface RecordedWalletRequest {
  method: string;
  params: unknown;
}

export type WalletReply = { result: unknown } | { rejection: unknown } | "hang";

/** A CIP-0103 provider that answers from a queue per method and records every request */
export function mockWallet(replies: Record<string, WalletReply[]>) {
  const requests: RecordedWalletRequest[] = [];
  const provider: CantonWalletProvider = {
    async request({ method, params }) {
      requests.push({ method, params });
      const reply = replies[method]?.shift();
      if (reply === undefined) throw { code: -32601, message: `no reply for ${method}` };
      if (reply === "hang") return new Promise<unknown>(() => {});
      if ("rejection" in reply) throw reply.rejection;
      return reply.result;
    },
  };
  return { provider, requests };
}

export const PARTY = `alice::1220${"ab".repeat(32)}`;
export const OTHER_PARTY = `other::1220${"cd".repeat(32)}`;
export const SYNCHRONIZER = `global-domain::1220${"11".repeat(32)}`;
export const OTHER_SYNCHRONIZER = `global-domain::1220${"22".repeat(32)}`;

export function walletAccount(overrides: Record<string, unknown> = {}) {
  return {
    primary: true,
    partyId: PARTY,
    status: "allocated",
    hint: "alice",
    publicKey: "key",
    namespace: "1220",
    networkId: "canton:testnet",
    signingProviderId: "participant",
    ...overrides,
  };
}

export function executedResult(commandId: string, updateId = "update-1") {
  return {
    tx: { status: "executed", commandId, payload: { updateId, completionOffset: 7 } },
  };
}

export function updateByIdResult(
  updateId: string,
  commandId: string,
  synchronizerId = SYNCHRONIZER,
) {
  return {
    update: {
      Transaction: { value: { updateId, commandId, synchronizerId, events: [] } },
    },
  };
}

export function connectedSynchronizersResult(...synchronizerIds: string[]) {
  return {
    connectedSynchronizers: synchronizerIds.map((synchronizerId) => ({
      synchronizerAlias: "global",
      synchronizerId,
      permission: "PARTICIPANT_PERMISSION_SUBMISSION",
    })),
  };
}
