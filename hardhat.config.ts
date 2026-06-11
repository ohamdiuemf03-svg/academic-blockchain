import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { defineConfig } from "hardhat/config";
import dotenv from "dotenv";
dotenv.config({ path: ".env" });

const { RPC_URL, PRIVATE_KEY } = process.env;

export default defineConfig({
  plugins: [hardhatToolboxViemPlugin],
  solidity: {
    profiles: {
      default: {
        version: "0.8.28",
      },
    },
  },
  networks: {
    localhost: {
      url: "http://127.0.0.1:8545",
    },
    ...(RPC_URL && PRIVATE_KEY ? {
      sepolia: {
        type: "http" as const,
        url: RPC_URL,
        accounts: [PRIVATE_KEY],
      },
    } : {}),
  },
});