import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { documentSchema } from '../validations/schemas.js';
import * as documentsController from '../controllers/documentsController.js';

const router = Router();

router.post('/', validate(documentSchema), documentsController.registerDocument);
router.get('/', documentsController.getDocumentsList);
router.get('/verify/:id/:hash', documentsController.verifyDocument);

export default router;
