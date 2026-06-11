import blockchainService from '../services/blockchainService.js';
import { AppError } from '../utils/AppError.js';

export async function registerDocument(req, res, next) {
    try {
        const { fileName, fileHash, targetGroup } = req.validated;
        const result = await blockchainService.registerDocument(fileName, fileHash, targetGroup);
        res.json({ success: true, tx: result.tx });
    } catch (error) {
        next(error);
    }
}

export async function getDocumentsList(req, res, next) {
    try {
        const documents = await blockchainService.getDocumentsList();
        res.json({ success: true, data: documents });
    } catch (error) {
        next(error);
    }
}

export async function verifyDocument(req, res, next) {
    try {
        const { id, hash } = req.params;
        const isValid = await blockchainService.verifyDocument(id, hash);
        res.json({ success: true, valid: isValid });
    } catch (error) {
        next(error);
    }
}
