import { contracts } from '../blockchain/client.js';

export function getConfig(req, res) {
    res.json({
        success: true,
        data: {
            network: {
                chainId: '0x7a69',
                chainName: 'Hardhat Local',
                rpcUrl: 'http://127.0.0.1:8545',
                nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 }
            },
            contracts: {
                announcementLog: {
                    address: contracts.announcementLog.address,
                    abi: contracts.announcementLog.abi
                },
                acknowledgmentLog: {
                    address: contracts.acknowledgmentLog.address,
                    abi: contracts.acknowledgmentLog.abi
                },
                documentRegistry: {
                    address: contracts.documentRegistry.address,
                    abi: contracts.documentRegistry.abi
                },
                roleManager: {
                    address: contracts.roleManager.address,
                    abi: contracts.roleManager.abi
                }
            }
        }
    });
}
