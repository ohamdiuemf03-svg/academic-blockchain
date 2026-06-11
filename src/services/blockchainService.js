import { publicClient, walletClient, contracts } from '../blockchain/client.js';
import { parseEther } from 'viem';
import { AppError } from '../utils/AppError.js';

async function getRoleBytes32(role) {
    if (role === 'professor' || role === '2') {
        return await publicClient.readContract({
            address: contracts.roleManager.address,
            abi: contracts.roleManager.abi,
            functionName: 'PROFESSOR_ROLE'
        });
    } else if (role === 'student' || role === '1') {
        return await publicClient.readContract({
            address: contracts.roleManager.address,
            abi: contracts.roleManager.abi,
            functionName: 'STUDENT_ROLE'
        });
    } else if (role === 'admin' || role === '3') {
        return await publicClient.readContract({
            address: contracts.roleManager.address,
            abi: contracts.roleManager.abi,
            functionName: 'ADMIN_ROLE'
        });
    }
    throw new AppError('Invalid role', 400, 'INVALID_ROLE');
}

async function assignRole(userAddress, role) {
    const roleBytes32 = await getRoleBytes32(role);
    const tx = await walletClient.writeContract({
        address: contracts.roleManager.address,
        abi: contracts.roleManager.abi,
        functionName: 'assignRole',
        args: [userAddress, roleBytes32]
    });
    return { tx };
}

async function assignGroup(userAddress, group) {
    const tx = await walletClient.writeContract({
        address: contracts.roleManager.address,
        abi: contracts.roleManager.abi,
        functionName: 'assignGroup',
        args: [userAddress, group]
    });
    return { tx };
}

async function getUserRole(address) {
    const data = await publicClient.readContract({
        address: contracts.roleManager.address,
        abi: contracts.roleManager.abi,
        functionName: 'getUserProfile',
        args: [address]
    });
    const roleMap = { 0: 'None', 1: 'Student', 2: 'Professor', 3: 'Admin' };
    return {
        address,
        role: roleMap[Number(data[0])] || 'None',
        group: data[1]
    };
}

async function getUserGroup(address) {
    return await publicClient.readContract({
        address: contracts.roleManager.address,
        abi: contracts.roleManager.abi,
        functionName: 'getGroup',
        args: [address]
    });
}

async function publishAnnouncement(title, content, category, targetGroup) {
    const contentHash = await computeContentHash(title, content);
    const tx = await walletClient.writeContract({
        address: contracts.announcementLog.address,
        abi: contracts.announcementLog.abi,
        functionName: 'publishAnnouncement',
        args: [category, targetGroup, contentHash],
        value: parseEther('0.001')
    });
    await publicClient.waitForTransactionReceipt({ hash: tx });

    const id = await getAnnouncementCount();
    const announcement = await getAnnouncement(id);

    return {
        tx,
        id: announcement.id.toString(),
        contentHash,
        timestamp: Number(announcement.timestamp),
        publisher: announcement.professor
    };
}

async function computeContentHash(title, content) {
    // Hash is computed off-chain, sent to contract
    const encoder = new TextEncoder();
    const data = encoder.encode(title + content);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return '0x' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function getAnnouncementCount() {
    return await publicClient.readContract({
        address: contracts.announcementLog.address,
        abi: contracts.announcementLog.abi,
        functionName: 'announcementCount'
    });
}

async function getAnnouncement(id) {
    return await publicClient.readContract({
        address: contracts.announcementLog.address,
        abi: contracts.announcementLog.abi,
        functionName: 'getAnnouncement',
        args: [BigInt(id)]
    });
}

async function getAnnouncementsList() {
    const count = await getAnnouncementCount();
    const announcements = [];
    for (let i = 1; i <= Number(count); i++) {
        const a = await getAnnouncement(i);
        announcements.push({
            id: a.id.toString(),
            professor: a.professor,
            publisher: a.professor,
            category: a.category,
            targetGroup: a.targetGroup,
            contentHash: a.contentHash,
            timestamp: Number(a.timestamp)
        });
    }
    return announcements;
}

async function verifyAnnouncement(id, contentHash) {
    return await publicClient.readContract({
        address: contracts.announcementLog.address,
        abi: contracts.announcementLog.abi,
        functionName: 'verify',
        args: [BigInt(id), contentHash]
    });
}

async function acknowledgeAnnouncement(announcementId, fromAddress) {
    const tx = await walletClient.writeContract({
        address: contracts.acknowledgmentLog.address,
        abi: contracts.acknowledgmentLog.abi,
        functionName: 'acknowledge',
        args: [BigInt(announcementId)],
        value: parseEther('0.0005'),
        account: fromAddress
    });
    return { tx };
}

async function checkAcknowledgement(address, announcementId) {
    return await publicClient.readContract({
        address: contracts.acknowledgmentLog.address,
        abi: contracts.acknowledgmentLog.abi,
        functionName: 'hasStudentAcknowledged',
        args: [address, BigInt(announcementId)]
    });
}

async function getTotalAcknowledgments() {
    return await publicClient.readContract({
        address: contracts.acknowledgmentLog.address,
        abi: contracts.acknowledgmentLog.abi,
        functionName: 'getTotalAcknowledgments'
    });
}

async function getAcknowledgementsByAnnouncement(announcementId) {
    return await publicClient.readContract({
        address: contracts.acknowledgmentLog.address,
        abi: contracts.acknowledgmentLog.abi,
        functionName: 'getAcknowledgmentsByAnnouncement',
        args: [BigInt(announcementId)]
    });
}

async function registerDocument(fileName, fileHash, targetGroup) {
    const tx = await walletClient.writeContract({
        address: contracts.documentRegistry.address,
        abi: contracts.documentRegistry.abi,
        functionName: 'registerDocument',
        args: [fileName, fileHash, targetGroup],
        value: parseEther('0.001')
    });
    return { tx };
}

async function getDocumentCount() {
    return await publicClient.readContract({
        address: contracts.documentRegistry.address,
        abi: contracts.documentRegistry.abi,
        functionName: 'documentCount'
    });
}

async function getDocument(id) {
    return await publicClient.readContract({
        address: contracts.documentRegistry.address,
        abi: contracts.documentRegistry.abi,
        functionName: 'getDocument',
        args: [BigInt(id)]
    });
}

async function getDocumentsList() {
    const count = await getDocumentCount();
    const documents = [];
    for (let i = 1; i <= Number(count); i++) {
        const d = await getDocument(i);
        documents.push({
            id: d.id.toString(),
            fileName: d.fileName,
            fileHash: d.fileHash,
            professor: d.professor,
            targetGroup: d.targetGroup,
            timestamp: new Date(Number(d.timestamp) * 1000).toISOString()
        });
    }
    return documents;
}

async function verifyDocument(id, fileHash) {
    return await publicClient.readContract({
        address: contracts.documentRegistry.address,
        abi: contracts.documentRegistry.abi,
        functionName: 'verifyDocument',
        args: [BigInt(id), fileHash]
    });
}

async function getBlockNumber() {
    const block = await publicClient.getBlock();
    return Number(block.number);
}

export default {
    assignRole,
    assignGroup,
    getUserRole,
    getUserGroup,
    publishAnnouncement,
    getAnnouncementCount,
    getAnnouncement,
    getAnnouncementsList,
    verifyAnnouncement,
    acknowledgeAnnouncement,
    checkAcknowledgement,
    getTotalAcknowledgments,
    getAcknowledgementsByAnnouncement,
    registerDocument,
    getDocumentCount,
    getDocument,
    getDocumentsList,
    verifyDocument,
    getBlockNumber
};
