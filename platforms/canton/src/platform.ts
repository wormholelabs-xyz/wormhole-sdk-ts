import type {
  Chain,
  ChainContext,
  ChainsConfig,
  ChainToPlatform,
  Network,
  SignedTx,
  StaticPlatformMethods,
  TokenAddress,
  TokenId,
  TxHash,
} from "@wormhole-foundation/sdk-connect";
import {
  PlatformContext,
  chainToPlatform,
  decimals,
  isNative,
  nativeChainIds,
  networkPlatformConfigs,
  Wormhole,
} from "@wormhole-foundation/sdk-connect";
import { CantonAddress } from "./address.js";
import { CantonChain } from "./chain.js";
import type { DisclosureAnchor } from "./anchor.js";
import { BlobEnvelopeAnchor } from "./anchor.js";
import type { CoreDisclosureServiceUrls, CorePackageIds } from "./constants.js";
import {
  DAML_DECIMAL_SCALE,
  cantonCoinInstruments,
  coreDisclosureServiceUrls,
  pinnedCorePackageIds,
} from "./constants.js";
import type { DisclosureSource } from "./disclosure.js";
import type { FallbackDisclosureSource } from "./disclosureFallback.js";
import { fallbackDisclosureSourceFromUrls } from "./disclosureFallback.js";
import { readHoldings, unlockedBalance } from "./holdings.js";
import type { FetchFunction, TokenProvider } from "./ledger.js";
import { CantonLedgerClient, staticTokenProvider, transactionFormatFor } from "./ledger.js";
import { parseCantonSignedTransaction } from "./signedTransaction.js";
import type { CantonWalletProvider } from "./wallet.js";
import type { CantonChains, CantonInstrumentId, CantonPlatformType } from "./types.js";
import { _platform, parseCantonPartyId } from "./types.js";

/** Canton settings that the generic chain config has no field for */
export interface CantonPlatformOptions {
  /**
   * Bearer tokens for the JSON Ledger API. Without one, a chain config `httpHeaders`
   * `Authorization: Bearer <token>` is used as a static token.
   */
  tokenProvider?: TokenProvider;
  /**
   * Where disclosed contracts come from (core protocol, NTT). Without one, the platform uses the
   * guardians' core disclosure service of the network.
   */
  disclosureSource?: DisclosureSource;
  /**
   * Base URL of the core disclosure service, or 1 to 16 URLs in the order they are tried, for a
   * network that has no entry in coreDisclosureServiceUrls
   */
  coreDisclosureServiceUrl?: CoreDisclosureServiceUrls;
  /**
   * Token decimals of instruments ("<admin>/<id>") with fewer than 10 decimals, such as an NTT
   * token (its manager's tokenDecimals). getDecimals and getBalance use them.
   */
  instrumentDecimals?: Readonly<Record<string, number>>;
  /**
   * Parties whose view of a transaction is read when a call names none, for example by
   * chain.parseTransaction(txid). The token must read as each of them; the party that submitted
   * a transaction can always read it. Without them a transaction is read for any party, which
   * needs a token with the CanReadAsAnyParty right.
   */
  readAs?: readonly string[];
  /**
   * Pinned wormhole-core package ids, for a network that has no entry in corePackageIds. The core
   * protocol client built from this platform (chain.getWormholeCore(), chain.parseTransaction)
   * uses them.
   */
  corePackageIds?: CorePackageIds;
  /**
   * Accept a plain http JSON Ledger API URL on a host that is not loopback although a bearer
   * token is sent to it. Default: true on Devnet, false on Testnet and Mainnet.
   */
  allowInsecureHttp?: boolean;
  /** Fetch for the JSON Ledger API and the disclosure service */
  fetch?: FetchFunction;
  /**
   * Read the ledger through this CIP-0103 wallet instead of the chain's rpc. getRpc then builds
   * a read-only client through the wallet's ledgerApi (see WalletLedgerClientOptions), so the
   * routes and protocol clients read as the wallet's user; the chain's rpc, tokenProvider,
   * allowInsecureHttp and fetch are not used for the ledger. Set readAs to the wallet's party.
   * Submit through a CantonWalletSigner (connectCantonWallet).
   */
  walletProvider?: CantonWalletProvider;
}

// A physical synchronizer id ends with "::<protocol>-<serial>"; the Ledger API takes the logical id.
const PHYSICAL_SUFFIX = /::\d+-\d+$/;

function bearerToken(headers: Record<string, string> | undefined): string | undefined {
  if (!headers) return undefined;
  const entry = Object.entries(headers).find(([name]) => name.toLowerCase() === "authorization");
  const match = entry ? /^Bearer\s+(.+)$/i.exec(entry[1]) : null;
  return match ? match[1] : undefined;
}

/**
 * The Canton platform. The RPC connection is a JSON Ledger API client of the user's own
 * participant; there is no default endpoint.
 */
export class CantonPlatform<N extends Network>
  extends PlatformContext<N, CantonPlatformType>
  implements StaticPlatformMethods<CantonPlatformType, typeof CantonPlatform>
{
  static _platform = _platform;

  readonly options: CantonPlatformOptions;
  private urlDisclosureSource: FallbackDisclosureSource | undefined;

  constructor(
    network: N,
    config?: ChainsConfig<N, CantonPlatformType>,
    options: CantonPlatformOptions = {},
  ) {
    super(network, config ?? networkPlatformConfigs(network, CantonPlatform._platform));
    if (options.walletProvider !== undefined && options.readAs === undefined)
      throw new Error(
        "CantonPlatformOptions.walletProvider needs readAs (the wallet's party): protocol clients would otherwise read as any party, which a wallet refuses",
      );
    this.options = options;
  }

  /**
   * The disclosure source: the configured one, or a fall-through source over the configured or
   * static URLs of the network, which runs the anchor checks on each answer. Throws when there is
   * neither, or when the anchor checks have no guardianGovernance party (contracts.coreBridge) or
   * no pinned package id.
   */
  disclosureSource(): DisclosureSource {
    if (this.options.disclosureSource) return this.options.disclosureSource;
    if (!this.urlDisclosureSource) {
      const urls = this.options.coreDisclosureServiceUrl ?? coreDisclosureServiceUrls[this.network];
      if (!urls)
        throw new Error(
          `No Canton disclosure source is configured and ${this.network} has no core disclosure service URL`,
        );
      this.urlDisclosureSource = fallbackDisclosureSourceFromUrls({
        urls,
        anchor: this.disclosureAnchor(),
        ...(this.options.fetch ? { fetch: this.options.fetch } : {}),
      });
    }
    return this.urlDisclosureSource;
  }

  /** The anchor of the URL source: the configured guardianGovernance and the pinned package ids */
  private disclosureAnchor(): DisclosureAnchor {
    const cantonChains = Object.entries(this.config).filter(
      ([chain, chainConfig]) => !!chainConfig && CantonPlatform.isSupportedChain(chain as Chain),
    );
    if (cantonChains.length !== 1)
      throw new Error(
        `The disclosure source needs exactly one configured Canton chain, found ${cantonChains.length}`,
      );
    const coreBridge = cantonChains[0]![1]!.contracts.coreBridge;
    if (!coreBridge)
      throw new Error(
        `No guardianGovernance party (contracts.coreBridge) is configured for Canton ${this.network}; the disclosure source checks every answer against it`,
      );
    return {
      policy: {
        guardianGovernance: parseCantonPartyId(coreBridge),
        packageIds: pinnedCorePackageIds(this.network, this.options.corePackageIds),
      },
      strategy: new BlobEnvelopeAnchor(),
    };
  }

  override getRpc<C extends CantonChains>(chain: C): CantonLedgerClient {
    // A configured source travels with the connection, so protocol clients built from it
    // (chain.getWormholeCore()) use it. Without one they use the network's disclosure service.
    const configuredSource =
      this.options.disclosureSource !== undefined ||
      this.options.coreDisclosureServiceUrl !== undefined;
    const sharedOptions = {
      ...(configuredSource ? { disclosureSource: this.disclosureSource() } : {}),
      ...(this.options.instrumentDecimals
        ? { instrumentDecimals: this.options.instrumentDecimals }
        : {}),
      ...(this.options.readAs ? { readAs: this.options.readAs } : {}),
      ...(this.options.corePackageIds ? { corePackageIds: this.options.corePackageIds } : {}),
    };
    if (this.options.walletProvider)
      return new CantonLedgerClient({
        ...sharedOptions,
        walletProvider: this.options.walletProvider,
        // The constructor refuses a walletProvider without readAs.
        readAs: this.options.readAs!,
      });
    const chainConfig = this.config[chain];
    if (!chainConfig?.rpc)
      throw new Error(
        `No JSON Ledger API URL is configured for ${chain}; there is no default, set the chain's rpc`,
      );
    const token = bearerToken(chainConfig.httpHeaders);
    return new CantonLedgerClient({
      baseUrl: chainConfig.rpc,
      ...sharedOptions,
      allowInsecureHttp: this.options.allowInsecureHttp ?? this.network === "Devnet",
      ...(this.options.tokenProvider
        ? { tokenProvider: this.options.tokenProvider }
        : token
        ? { tokenProvider: staticTokenProvider(token) }
        : {}),
      ...(this.options.fetch ? { fetch: this.options.fetch } : {}),
    });
  }

  override getChain<C extends CantonChains>(
    chain: C,
    rpc?: CantonLedgerClient,
  ): ChainContext<N, C, ChainToPlatform<C>> {
    if (chain in this.config) return new CantonChain<N, C>(chain, this, rpc);
    throw new Error("No configuration available for chain: " + chain);
  }

  static isSupportedChain(chain: Chain): boolean {
    return chainToPlatform(chain) === CantonPlatform._platform;
  }

  /** Canton Coin. Its balance is the unlocked Amulet holdings (see getBalance). */
  static nativeTokenId<N extends Network, C extends CantonChains>(
    _network: N,
    chain: C,
  ): TokenId<C> {
    if (!CantonPlatform.isSupportedChain(chain))
      throw new Error(`invalid chain for Canton: ${chain}`);
    return Wormhole.tokenId(chain, "native");
  }

  static isNativeTokenId<N extends Network, C extends CantonChains>(
    _network: N,
    chain: C,
    tokenId: TokenId<C>,
  ): boolean {
    return (
      CantonPlatform.isSupportedChain(chain) && tokenId.chain === chain && isNative(tokenId.address)
    );
  }

  /**
   * The Canton Coin instrument of the connection (CantonLedgerClientSharedOptions
   * cantonCoinInstrument), else of the network. Throws when there is neither.
   */
  static cantonCoinInstrument(network: Network, rpc: CantonLedgerClient): CantonInstrumentId {
    if (rpc.cantonCoinInstrument) return rpc.cantonCoinInstrument;
    const instrument = cantonCoinInstruments[network];
    if (!instrument)
      throw new Error(
        `The native balance on Canton ${network} needs the Canton Coin instrument: set cantonCoinInstrument on the ledger client`,
      );
    return new CantonAddress(instrument).toInstrument();
  }

  /**
   * The decimals of a token. A CIP-0056 amount is a Daml Decimal, which has 10 fractional digits,
   * and the ledger keeps no decimals per instrument. An instrument listed in the connection's
   * instrumentDecimals (CantonPlatformOptions) has those decimals, for example an NTT token with
   * its manager's tokenDecimals; every other instrument has 10.
   */
  static async getDecimals<C extends CantonChains>(
    _network: Network,
    _chain: C,
    rpc: CantonLedgerClient,
    token: TokenAddress<C>,
  ): Promise<number> {
    if (isNative(token)) return decimals.nativeDecimals(CantonPlatform._platform);
    const instrument = new CantonAddress(token.toString());
    instrument.toInstrument();
    return rpc.instrumentDecimals[instrument.address] ?? DAML_DECIMAL_SCALE;
  }

  /**
   * The unlocked CIP-0056 balance of a party in an instrument ("<admin>/<id>"), in units of the
   * instrument's decimals (see getDecimals), rounded down. Locked holdings are not counted.
   */
  static async getBalance<C extends CantonChains>(
    network: Network,
    chain: C,
    rpc: CantonLedgerClient,
    walletAddr: string,
    token: TokenAddress<C>,
  ): Promise<bigint | null> {
    const owner = new CantonAddress(walletAddr).toParty();
    if (isNative(token)) {
      const cantonCoin = CantonPlatform.cantonCoinInstrument(network, rpc);
      return unlockedBalance(await readHoldings(rpc, owner), cantonCoin, DAML_DECIMAL_SCALE);
    }
    const instrument = new CantonAddress(token.toString()).toInstrument();
    const tokenDecimals = await CantonPlatform.getDecimals(network, chain, rpc, token);
    const balance = unlockedBalance(await readHoldings(rpc, owner), instrument, DAML_DECIMAL_SCALE);
    return balance / 10n ** BigInt(DAML_DECIMAL_SCALE - tokenDecimals);
  }

  /** The participant's ledger end offset. Offsets are local to each participant. */
  static async getLatestBlock(rpc: CantonLedgerClient): Promise<number> {
    return rpc.ledgerEnd();
  }

  /** Same as getLatestBlock: finality on Canton is immediate */
  static async getLatestFinalizedBlock(rpc: CantonLedgerClient): Promise<number> {
    return rpc.ledgerEnd();
  }

  /**
   * Executes transactions that external parties prepared and signed (CantonSignedTransaction), in
   * order, and returns their update ids. Every transaction is checked before the first is sent. A
   * ledger error is rethrown as it is; isDefiniteLedgerRejection tells whether the command can
   * still commit. Needs an HTTP ledger client.
   */
  static async sendWait<C extends CantonChains>(
    _chain: C,
    rpc: CantonLedgerClient,
    stxns: SignedTx[],
  ): Promise<TxHash[]> {
    const signedTransactions = stxns.map((stxn) => parseCantonSignedTransaction(stxn));
    const updateIds: TxHash[] = [];
    for (const signedTransaction of signedTransactions) {
      const { partySignatures, ...request } = signedTransaction;
      const transaction = await rpc.executeAndWaitForTransaction({
        ...request,
        partySignatures: { signatures: partySignatures },
        transactionFormat: transactionFormatFor(partySignatures.map(({ party }) => party)),
      });
      updateIds.push(transaction.updateId);
    }
    return updateIds;
  }

  /** The network of a synchronizer id, physical or logical, through the native chain ids */
  static chainFromChainId(chainId: string | bigint): [Network, CantonChains] {
    const synchronizerId = String(chainId).replace(PHYSICAL_SUFFIX, "");
    let pair: readonly [Network, Chain] | undefined;
    try {
      // The Canton entries are typed `never` until a network has a synchronizer id.
      pair = nativeChainIds.platformNativeChainIdToNetworkChain(
        CantonPlatform._platform,
        synchronizerId as never,
      ) as readonly [Network, Chain] | undefined;
    } catch {
      pair = undefined;
    }
    if (!pair || !CantonPlatform.isSupportedChain(pair[1]))
      throw new Error(`Unknown Canton synchronizer id ${synchronizerId}`);
    return [pair[0], pair[1] as CantonChains];
  }

  /** The network of the synchronizers the participant is connected to */
  static async chainFromRpc(rpc: CantonLedgerClient): Promise<[Network, CantonChains]> {
    const synchronizers = await rpc.connectedSynchronizers();
    const known = new Map<string, [Network, CantonChains]>();
    for (const { synchronizerId } of synchronizers) {
      try {
        const pair = CantonPlatform.chainFromChainId(synchronizerId);
        known.set(pair.join("/"), pair);
      } catch {
        // A participant may also be connected to private synchronizers.
      }
    }
    if (known.size !== 1)
      throw new Error(
        `The participant is connected to ${
          synchronizers.map((s) => s.synchronizerId).join(", ") || "no synchronizer"
        }; ` + `expected exactly one known Canton synchronizer, found ${known.size}`,
      );
    return [...known.values()][0]!;
  }
}

/**
 * A CantonPlatform class with these options bound. It is for code that constructs the platform as
 * `new Platform(network, config)` and so cannot pass CantonPlatformOptions, as the Wormhole class
 * does. Options passed to the constructor override the bound ones.
 */
export function cantonPlatformWithOptions(options: CantonPlatformOptions): typeof CantonPlatform {
  return class CantonPlatformWithOptions<N extends Network> extends CantonPlatform<N> {
    constructor(
      network: N,
      config?: ChainsConfig<N, CantonPlatformType>,
      overrides: CantonPlatformOptions = {},
    ) {
      super(network, config, { ...options, ...overrides });
    }
  };
}
