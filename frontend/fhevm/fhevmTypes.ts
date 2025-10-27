import type { FhevmInstance as SDKFhevmInstance, FhevmInstanceConfig as SDKFhevmInstanceConfig, HandleContractPair, DecryptedResults } from "@zama-fhe/relayer-sdk/bundle";
import type { FhevmInstanceConfig as SDKWebFhevmInstanceConfig } from "@zama-fhe/relayer-sdk/web";

export type { HandleContractPair, DecryptedResults };

export type FhevmInstance = SDKFhevmInstance;
export type FhevmInstanceConfig = SDKFhevmInstanceConfig & SDKWebFhevmInstanceConfig;

export type EIP712Type = {
  domain: {
    chainId: number;
    name: string;
    verifyingContract: `0x${string}`;
    version: string;
  };
  message: any;
  primaryType: string;
  types: {
    [key: string]: { name: string; type: string }[];
  };
};


