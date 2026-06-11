import { Router } from 'express';
import { validate, validateParams } from '../middleware/validate.js';
import {
    publishAnnouncementSchema,
    saveLocalAnnouncementSchema,
    getAnnouncementParamsSchema
} from '../validations/schemas.js';
import * as announcementsController from '../controllers/announcementsController.js';

const router = Router();

router.post('/', validate(publishAnnouncementSchema), announcementsController.publishAnnouncement);
router.post('/local', validate(saveLocalAnnouncementSchema), announcementsController.saveLocalAnnouncement);
router.get('/', announcementsController.getAnnouncementsList);
router.get('/:id', validateParams(getAnnouncementParamsSchema), announcementsController.getAnnouncement);

export default router;
