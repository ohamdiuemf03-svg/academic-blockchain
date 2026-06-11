import { createWalletClient, createPublicClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { hardhat } from 'viem/chains';
import dotenv from 'dotenv';
import { readFileSync } from 'fs';

dotenv.config();

const requiredEnvVars = ['PRIVATE_KEY', 'RPC_URL', 'ROLE_MANAGER_ADDRESS', 'ANNOUNCEMENT_LOG_ADDRESS', 'DOCUMENT_REGISTRY_ADDRESS', 'ACKNOWLEDGMENT_LOG_ADDRESS'];
for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
        throw new Error(`Missing required environment variable: ${envVar}`);
    }
}

export const account = privateKeyToAccount(process.env.PRIVATE_KEY);

export const publicClient = createPublicClient({
    chain: hardhat,
    transport: http(process.env.RPC_URL)
});

export const walletClient = createWalletClient({
    account,
    chain: hardhat,
    transport: http(process.env.RPC_URL)
});

const loadABI = (contractName) => {
    const path = `./artifacts/contracts/${contractName}.sol/${contractName}.json`;
    try {
        const file = JSON.parse(readFileSync(path, 'utf8'));
        return file.abi;
    } catch (err) {
        console.error(`\n❌ Cannot load ABI for "${contractName}".`);
        console.error(`   File not found: ${path}`);
        console.error('   Make sure you have compiled and deployed the contracts first:');
        console.error('   > npm run compile');
        console.error('   > npx hardhat ignition deploy ./ignition/modules/Deploy.ts --network localhost\n');
        process.exit(1);
    }
};

export const contracts = {
    roleManager: {
        address: process.env.ROLE_MANAGER_ADDRESS,
        abi: loadABI('RoleManager')
    },
    announcementLog: {
        address: process.env.ANNOUNCEMENT_LOG_ADDRESS,
        abi: loadABI('AnnouncementLog')
    },
    documentRegistry: {
        address: process.env.DOCUMENT_REGISTRY_ADDRESS,
        abi: loadABI('DocumentRegistry')
    },
    acknowledgmentLog: {
        address: process.env.ACKNOWLEDGMENT_LOG_ADDRESS,
        abi: loadABI('AcknowledgmentLog')
    }
};
