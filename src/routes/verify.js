import { Router } from 'express';
import { validateParams } from '../middleware/validate.js';
import { getAnnouncementParamsSchema } from '../validations/schemas.js';
import * as announcementsController from '../controllers/announcementsController.js';

const router = Router();

router.get('/:id', validateParams(getAnnouncementParamsSchema), announcementsController.verifyAnnouncement);

export default router;
