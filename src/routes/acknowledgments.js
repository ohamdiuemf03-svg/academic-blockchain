import { Router } from 'express';
import { validate, validateParams } from '../middleware/validate.js';
import { acknowledgeSchema, checkAcknowledgeParamsSchema } from '../validations/schemas.js';
import * as acknowledgmentsController from '../controllers/acknowledgmentsController.js';

const router = Router();

router.post('/', validate(acknowledgeSchema), acknowledgmentsController.acknowledge);
router.get('/:address/:id', validateParams(checkAcknowledgeParamsSchema), acknowledgmentsController.checkAcknowledgement);
router.get('/announcement/:id', acknowledgmentsController.getAcknowledgmentsByAnnouncement);

export default router;
