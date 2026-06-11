import { askAgent } from '../ai/ragService.js';

export async function askQuestion(req, res, next) {
    try {
        const { question, studentGroup } = req.validated;
        const answer = await askAgent(question, studentGroup || 'all');
        res.json({ success: true, answer });
    } catch (error) {
        next(error);
    }
}
