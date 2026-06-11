import { createWalletClient, createPublicClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { hardhat } from 'viem/chains';
import { readFileSync } from 'fs';
import dotenv from 'dotenv';
dotenv.config();

const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:8545';
const ROLE_MANAGER = process.env.ROLE_MANAGER_ADDRESS || '0x5FbDB2315678afecb367f032d93F642f64180aa3';

// Comptes Hardhat déterministes (mnemonic: "test test test test test test test test test test test junk")
const PROFESSOR = '0x70997970c51812dc3a010c7d01b50e0d17dc79c8' as const;
const STUDENT_1 = '0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc' as const;
const STUDENT_2 = '0x90f79bf6eb2c4f870365e785982e1f101e93b906' as const;
const STUDENT_3 = '0x15d34aaf54267db7d7c367839aaf71a00a2c6a65' as const;
const STUDENT_4 = '0x9965507d1a55bcc2695c58ba16fb37d819b0a4dc' as const;

const account = privateKeyToAccount(process.env.PRIVATE_KEY as `0x${string}`);

const publicClient = createPublicClient({
  chain: hardhat,
  transport: http(RPC_URL)
});

const walletClient = createWalletClient({
  account,
  chain: hardhat,
  transport: http(RPC_URL)
});

function loadABI(name: string) {
  const path = `./artifacts/contracts/${name}.sol/${name}.json`;
  return JSON.parse(readFileSync(path, 'utf8')).abi;
}

async function main() {
  const rm = {
    address: ROLE_MANAGER as `0x${string}`,
    abi: loadABI('RoleManager')
  };

  const PROFESSOR_ROLE = await publicClient.readContract({ ...rm, functionName: 'PROFESSOR_ROLE' });
  const STUDENT_ROLE = await publicClient.readContract({ ...rm, functionName: 'STUDENT_ROLE' });

  console.log('Assigning roles...');
  await walletClient.writeContract({ ...rm, functionName: 'assignRole', args: [PROFESSOR, PROFESSOR_ROLE] });
  await walletClient.writeContract({ ...rm, functionName: 'assignRole', args: [STUDENT_1, STUDENT_ROLE] });
  await walletClient.writeContract({ ...rm, functionName: 'assignRole', args: [STUDENT_2, STUDENT_ROLE] });
  await walletClient.writeContract({ ...rm, functionName: 'assignRole', args: [STUDENT_3, STUDENT_ROLE] });
  await walletClient.writeContract({ ...rm, functionName: 'assignRole', args: [STUDENT_4, STUDENT_ROLE] });

  console.log('Assigning groups...');
  await walletClient.writeContract({ ...rm, functionName: 'assignGroup', args: [PROFESSOR, 'MF1'] });
  await walletClient.writeContract({ ...rm, functionName: 'assignGroup', args: [STUDENT_1, 'MF1'] });
  await walletClient.writeContract({ ...rm, functionName: 'assignGroup', args: [STUDENT_2, 'MF2'] });
  await walletClient.writeContract({ ...rm, functionName: 'assignGroup', args: [STUDENT_3, 'MF1'] });
  await walletClient.writeContract({ ...rm, functionName: 'assignGroup', args: [STUDENT_4, 'MF2'] });

  console.log('\n=== DEMO ACCOUNTS ===');
  console.log('ADMIN     :', account.address);
  console.log('PROFESSOR :', PROFESSOR, '| groupe MF1');
  console.log('STUDENT 1 :', STUDENT_1, '| groupe MF1');
  console.log('STUDENT 2 :', STUDENT_2, '| groupe MF2');
  console.log('STUDENT 3 :', STUDENT_3, '| groupe MF1');
  console.log('STUDENT 4 :', STUDENT_4, '| groupe MF2');
  console.log('=====================');
  console.log('Rôles assignés avec succès ✅');
}

main().catch(console.error);
