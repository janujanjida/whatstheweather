import { isAddress, Eip1193Provider, JsonRpcProvider } from "ethers";
import { publicKeyStorageGet, publicKeyStorageSet } from "./publicKeyStorage";
import { RelayerSDKLoader, isFhevmWindowType, FhevmWindowType } from "./RelayerSDKLoader";

export class FhevmAbortError extends Error {
  constructor(message = "FHEVM operation was cancelled") {
    super(message);
    this.name = "FhevmAbortError";
  }
}

export type FhevmInstance = any;

const isFhevmInitialized = (): boolean => {
  if (!isFhevmWindowType(window)) return false;
  return (window as FhevmWindowType).relayerSDK.__initialized__ === true;
};

export type FhevmRelayerStatusType =
  | "sdk-loading"
  | "sdk-loaded"
  | "sdk-initializing"
  | "sdk-initialized"
  | "creating";

async function getWeb3Client(rpcUrl: string) {
  const rpc = new JsonRpcProvider(rpcUrl);
  try {
    const version = await rpc.send("web3_clientVersion", []);
    return version;
  } catch (e) {
    const err = new Error(
      `The URL ${rpcUrl} is not a Web3 node or is not reachable. Please check the endpoint.`
    );
    ;(err as any).code = "WEB3_CLIENTVERSION_ERROR";
    ;(err as any).cause = e;
    throw err;
  } finally {
    rpc.destroy();
  }
}

async function getFHEVMRelayerMetadata(rpcUrl: string) {
  const rpc = new JsonRpcProvider(rpcUrl);
  try {
    const version = await rpc.send("fhevm_relayer_metadata", []);
    return version;
  } catch (e) {
    const err = new Error(
      `The URL ${rpcUrl} is not a FHEVM Hardhat node or is not reachable. Please check the endpoint.`
    );
    ;(err as any).code = "FHEVM_RELAYER_METADATA_ERROR";
    ;(err as any).cause = e;
    throw err;
  } finally {
    rpc.destroy();
  }
}

async function tryFetchFHEVMHardhatNodeRelayerMetadata(
  rpcUrl: string
): Promise<
  | { ACLAddress: `0x${string}`; InputVerifierAddress: `0x${string}`; KMSVerifierAddress: `0x${string}` }
  | undefined
> {
  const version = await getWeb3Client(rpcUrl);
  if (typeof version !== "string" || !version.toLowerCase().includes("hardhat")) {
    return undefined;
  }
  try {
    const metadata = await getFHEVMRelayerMetadata(rpcUrl);
    if (
      !metadata ||
      typeof metadata !== "object" ||
      typeof (metadata as any).ACLAddress !== "string" ||
      typeof (metadata as any).InputVerifierAddress !== "string" ||
      typeof (metadata as any).KMSVerifierAddress !== "string"
    ) {
      return undefined;
    }
    if (
      !(isAddress((metadata as any).ACLAddress) &&
        isAddress((metadata as any).InputVerifierAddress) &&
        isAddress((metadata as any).KMSVerifierAddress))
    ) {
      return undefined;
    }
    return metadata as any;
  } catch {
    return undefined;
  }
}

async function getChainId(providerOrUrl: Eip1193Provider | string): Promise<number> {
  if (typeof providerOrUrl === "string") {
    const p = new JsonRpcProvider(providerOrUrl);
    const net = await p.getNetwork();
    p.destroy();
    return Number(net.chainId);
  }
  const hex = await providerOrUrl.request({ method: "eth_chainId" });
  return parseInt(hex as string, 16);
}

async function resolve(providerOrUrl: Eip1193Provider | string, mockChains?: Record<number, string>): Promise<{ isMock: boolean; rpcUrl?: string; chainId: number; }>{
  const chainId = await getChainId(providerOrUrl);
  let rpcUrl = typeof providerOrUrl === "string" ? providerOrUrl : undefined;
  const mocks = { 31337: "http://localhost:8545", ...(mockChains ?? {}) } as Record<number, string>;
  if (Object.prototype.hasOwnProperty.call(mocks, chainId)) {
    if (!rpcUrl) rpcUrl = mocks[chainId];
    return { isMock: true, rpcUrl, chainId };
  }
  return { isMock: false, rpcUrl, chainId };
}

export async function createFhevmInstance(parameters: {
  provider: Eip1193Provider | string;
  mockChains?: Record<number, string>;
  signal: AbortSignal;
  onStatusChange?: (s: FhevmRelayerStatusType) => void;
}): Promise<FhevmInstance> {
  const { provider: providerOrUrl, mockChains, signal, onStatusChange } = parameters;
  const notify = (s: FhevmRelayerStatusType) => onStatusChange?.(s);
  const throwIfAborted = () => { if (signal.aborted) throw new FhevmAbortError(); };

  const { isMock, rpcUrl, chainId } = await resolve(providerOrUrl, mockChains);

  if (isMock && rpcUrl) {
    const meta = await tryFetchFHEVMHardhatNodeRelayerMetadata(rpcUrl);
    if (meta) {
      notify("creating");
      const fhevmMock = await import("./mock/fhevmMock");
      // @ts-ignore mock-utils returns compatible instance
      const mockInstance = await fhevmMock.fhevmMockCreateInstance({ rpcUrl, chainId, metadata: meta });
      throwIfAborted();
      return mockInstance;
    }
  }

  if (!isFhevmWindowType(window)) {
    notify("sdk-loading");
    await new RelayerSDKLoader({}).load();
    throwIfAborted();
    notify("sdk-loaded");
  }

  if (!isFhevmInitialized()) {
    notify("sdk-initializing");
    const win = window as unknown as FhevmWindowType;
    const ok = await win.relayerSDK.initSDK();
    win.relayerSDK.__initialized__ = ok;
    if (!ok) throw new Error("relayerSDK.initSDK failed");
    throwIfAborted();
    notify("sdk-initialized");
  }

  const relayerSDK = (window as unknown as FhevmWindowType).relayerSDK;
  const aclAddressStr = relayerSDK.SepoliaConfig.aclContractAddress;
  if (!isAddress(aclAddressStr)) {
    throw new Error(`Invalid address: ${aclAddressStr}`);
  }
  const aclAddress = aclAddressStr as `0x${string}`;
  const pub = await publicKeyStorageGet(aclAddress);
  throwIfAborted();

  const config = {
    ...relayerSDK.SepoliaConfig,
    network: providerOrUrl,
    publicKey: pub.publicKey,
    publicParams: pub.publicParams,
  };

  notify("creating");
  const instance = await relayerSDK.createInstance(config);
  await publicKeyStorageSet(aclAddress, instance.getPublicKey(), instance.getPublicParams(2048));
  throwIfAborted();
  return instance;
}


