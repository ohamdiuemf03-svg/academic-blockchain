import { createPublicClient, http } from 'viem';
import { hardhat } from 'viem/chains';

const client = createPublicClient({
  chain: hardhat,
  transport: http('http://127.0.0.1:8545')
});

const announcementLogAddress = '0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512';

async function main() {
  const code = await client.getCode({ address: announcementLogAddress });
  console.log('Code length:', code ? code.length : 'no code');
  
  if (!code || code === '0x') {
    console.log('❌ No contract at this address!');
  } else {
    console.log('✓ Contract exists at this address');
    
    try {
      const count = await client.readContract({
        address: announcementLogAddress,
        abi: [{
          name: 'announcementCount',
          type: 'function',
          inputs: [],
          outputs: [{ type: 'uint256' }],
          stateMutability: 'view'
        }],
        functionName: 'announcementCount'
      });
      console.log('✓ announcementCount:', count);
    } catch (e) {
      console.log('❌ Error calling announcementCount:', e.message);
    }
  }
}

main();