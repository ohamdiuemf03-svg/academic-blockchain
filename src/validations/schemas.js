import { z } from 'zod';

export const assignRoleSchema = z.object({
    userAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid Ethereum address'),
    role: z.string().refine(val => ['professor', 'student', 'admin', '1', '2', '3'].includes(val), {
        message: 'Role must be professor, student, or admin'
    })
});

export const assignGroupSchema = z.object({
    userAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid Ethereum address'),
    group: z.string().min(1, 'Group is required').max(50)
});

export const publishAnnouncementSchema = z.object({
    title: z.string().min(1, 'Title is required').max(200).trim(),
    content: z.string().min(1, 'Content is required').max(2000).trim(),
    category: z.string().min(1, 'Category is required').default('general'),
    targetGroup: z.string().min(1, 'Target group is required').default('all')
});

export const saveLocalAnnouncementSchema = publishAnnouncementSchema.extend({
    id: z.union([
        z.string().regex(/^\d+$/, 'Invalid announcement ID'),
        z.number().int().positive()
    ]).transform(Number),
    timestamp: z.union([
        z.string().regex(/^\d+$/, 'Invalid timestamp'),
        z.number().int().nonnegative()
    ]).transform(Number),
    publisher: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid Ethereum address')
});

export const documentSchema = z.object({
    fileName: z.string().min(1, 'File name is required').max(200).trim(),
    fileHash: z.string().regex(/^0x[a-fA-F0-9]{64}$/, 'Invalid SHA-256 hash'),
    targetGroup: z.string().min(1, 'Target group is required').default('all')
});

export const acknowledgeSchema = z.object({
    announcementId: z.string().regex(/^\d+$/, 'Invalid announcement ID').transform(Number)
});

export const askAgentSchema = z.object({
    question: z.string().min(1, 'Question is required').max(1000).trim(),
    walletAddress: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid Ethereum address').optional(),
    studentGroup: z.string().optional()
});

export const getRoleParamsSchema = z.object({
    address: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid Ethereum address')
});

export const getGroupParamsSchema = z.object({
    address: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid Ethereum address')
});

export const getAnnouncementParamsSchema = z.object({
    id: z.string().regex(/^\d+$/, 'Invalid announcement ID')
});

export const checkAcknowledgeParamsSchema = z.object({
    address: z.string().regex(/^0x[a-fA-F0-9]{40}$/, 'Invalid Ethereum address'),
    id: z.string().regex(/^\d+$/, 'Invalid announcement ID')
});
