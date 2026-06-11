import blockchainService from '../services/blockchainService.js';

export async function getAnalytics(req, res, next) {
    try {
        const [announcements, totalAcks, blockNumber] = await Promise.all([
            blockchainService.getAnnouncementsList(),
            blockchainService.getTotalAcknowledgments(),
            blockchainService.getBlockNumber()
        ]);

        const ackData = [];
        for (const a of announcements) {
            const acks = await blockchainService.getAcknowledgementsByAnnouncement(a.id);
            ackData.push({
                announcementId: a.id,
                title: `#${a.id}`,
                count: acks.length,
                group: a.targetGroup
            });
        }

        res.json({
            success: true,
            data: {
                totalAnnouncements: announcements.length,
                totalAcknowledgments: Number(totalAcks),
                blockNumber,
                acknowledgmentsByAnnouncement: ackData
            }
        });
    } catch (error) {
        next(error);
    }
}
