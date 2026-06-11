import blockchainService from '../services/blockchainService.js';
import { AppError } from '../utils/AppError.js';

export async function assignRole(req, res, next) {
    try {
        const { userAddress, role } = req.validated;
        const result = await blockchainService.assignRole(userAddress, role);
        res.json({ success: true, tx: result.tx });
    } catch (error) {
        next(error);
    }
}

export async function assignGroup(req, res, next) {
    try {
        const { userAddress, group } = req.validated;
        const result = await blockchainService.assignGroup(userAddress, group);
        res.json({ success: true, tx: result.tx });
    } catch (error) {
        next(error);
    }
}

export async function getRole(req, res, next) {
    try {
        const result = await blockchainService.getUserRole(req.params.address);
        res.json(result);
    } catch (error) {
        next(error);
    }
}

export async function getGroup(req, res, next) {
    try {
        const group = await blockchainService.getUserGroup(req.params.address);
        res.json({ address: req.params.address, group });
    } catch (error) {
        next(error);
    }
}
