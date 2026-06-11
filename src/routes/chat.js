import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { askAgentSchema } from '../validations/schemas.js';
import * as chatController from '../controllers/chatController.js';

const router = Router();

router.post('/', validate(askAgentSchema), chatController.askQuestion);

export default router;
