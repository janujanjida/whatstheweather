import { ethers } from "ethers";
import { MockFhevmInstance } from "@fhevm/mock-utils";

type RelayerMetadata = {
  ACLAddress: `0x${string}`;
  InputVerifierAddress: `0x${string}`;
  KMSVerifierAddress: `0x${string}`;
};

export async function fhevmMockCreateInstance(parameters: {
  rpcUrl: string;
  chainId: number;
  metadata: RelayerMetadata;
}) {
  const { rpcUrl, chainId, metadata } = parameters;

  // A MinimalProvider with a send(method, params) is required by mock-utils relayer
  const relayerProvider = new ethers.JsonRpcProvider(rpcUrl);
  const readonlyEthersProvider = new ethers.JsonRpcProvider(rpcUrl);

  const config = {
    verifyingContractAddressDecryption: metadata.KMSVerifierAddress,
    verifyingContractAddressInputVerification: metadata.InputVerifierAddress,
    kmsContractAddress: metadata.KMSVerifierAddress,
    inputVerifierContractAddress: metadata.InputVerifierAddress,
    aclContractAddress: metadata.ACLAddress,
    chainId,
    // In local Hardhat setup, gatewayChainId equals the running chain id
    gatewayChainId: chainId,
  } as const;

  const instance = await MockFhevmInstance.create(
    // relayer provider (MinimalProvider)
    (relayerProvider as unknown) as any,
    // readonly ethers provider
    readonlyEthersProvider,
    config
  );
  return instance;
}


