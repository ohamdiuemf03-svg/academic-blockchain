import blockchainService from '../services/blockchainService.js';

export async function acknowledge(req, res, next) {
    try {
        const { announcementId } = req.validated;
        const result = await blockchainService.acknowledgeAnnouncement(announcementId, req.body.studentAddress);
        res.json({ success: true, tx: result.tx });
    } catch (error) {
        next(error);
    }
}

export async function checkAcknowledgement(req, res, next) {
    try {
        const { address, id } = req.params;
        const hasRead = await blockchainService.checkAcknowledgement(address, id);
        res.json({ success: true, hasRead });
    } catch (error) {
        next(error);
    }
}

export async function getAcknowledgmentsByAnnouncement(req, res, next) {
    try {
        const acks = await blockchainService.getAcknowledgementsByAnnouncement(req.params.id);
        res.json({ success: true, data: acks });
    } catch (error) {
        next(error);
    }
}
