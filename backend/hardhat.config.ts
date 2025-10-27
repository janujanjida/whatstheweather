import "dotenv/config";
import { HardhatUserConfig } from "hardhat/config";
import "@nomicfoundation/hardhat-toolbox";
import "hardhat-deploy";

const PRIVATE_KEY = process.env.PRIVATE_KEY ?? "";
const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL ?? "";
const MNEMONIC = process.env.MNEMONIC ?? "";

const sepoliaAccounts = MNEMONIC
  ? { mnemonic: MNEMONIC }
  : (PRIVATE_KEY ? [PRIVATE_KEY] : []);

const config: HardhatUserConfig = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 }
    }
  },
  namedAccounts: {
    deployer: {
      default: 0,
    },
  },
  networks: {
    hardhat: {
    },
    sepolia: {
      url: SEPOLIA_RPC_URL || "https://eth-sepolia.public.blastapi.io",
      accounts: sepoliaAccounts,
      chainId: 11155111,
    },
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
    deploy: "./deploy",
  },
};

export default config;


