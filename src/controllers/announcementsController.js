import blockchainService from '../services/blockchainService.js';
import { AppError } from '../utils/AppError.js';
import { enrichAnnouncement, enrichAnnouncements, saveAnnouncementContent } from '../store/announcementStore.js';

export async function publishAnnouncement(req, res, next) {
    try {
        const { title, content, category, targetGroup } = req.validated;
        const result = await blockchainService.publishAnnouncement(title, content, category, targetGroup);
        const localContent = saveAnnouncementContent(result.id, {
            title,
            content,
            category,
            targetGroup,
            timestamp: result.timestamp,
            publisher: result.publisher
        });

        res.json({
            success: true,
            tx: result.tx,
            id: result.id,
            contentHash: result.contentHash,
            data: {
                id: result.id,
                contentHash: result.contentHash,
                ...localContent
            }
        });
    } catch (error) {
        next(error);
    }
}

export async function saveLocalAnnouncement(req, res, next) {
    try {
        const { id, title, content, category, targetGroup, timestamp, publisher } = req.validated;
        const saved = saveAnnouncementContent(id, {
            title,
            content,
            category,
            targetGroup,
            timestamp,
            publisher
        });

        res.json({ success: true, data: { id: String(id), ...saved } });
    } catch (error) {
        next(error);
    }
}

export async function getAnnouncementsList(req, res, next) {
    try {
        const announcements = enrichAnnouncements(await blockchainService.getAnnouncementsList());
        res.json({ success: true, data: announcements });
    } catch (error) {
        next(error);
    }
}

export async function getAnnouncement(req, res, next) {
    try {
        const a = await blockchainService.getAnnouncement(req.params.id);
        if (!a) {
            throw new AppError('Announcement not found', 404, 'NOT_FOUND');
        }
        const announcement = enrichAnnouncement({
            id: a.id.toString(),
            professor: a.professor,
            publisher: a.professor,
            category: a.category,
            targetGroup: a.targetGroup,
            contentHash: a.contentHash,
            timestamp: Number(a.timestamp)
        });

        res.json({
            success: true,
            data: announcement
        });
    } catch (error) {
        next(error);
    }
}

export async function verifyAnnouncement(req, res, next) {
    try {
        const a = await blockchainService.getAnnouncement(req.params.id);
        if (!a || !a.contentHash) {
            return res.json({ success: true, valid: false, reason: 'Announcement not found' });
        }
        res.json({
            success: true,
            valid: true,
            data: {
                id: a.id.toString(),
                professor: a.professor,
                publisher: a.professor,
                category: a.category,
                targetGroup: a.targetGroup,
                contentHash: a.contentHash,
                timestamp: Number(a.timestamp)
            }
        });
    } catch (error) {
        next(error);
    }
}
