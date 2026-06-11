import { Router } from 'express';
import { validate, validateParams } from '../middleware/validate.js';
import { assignRoleSchema, assignGroupSchema, getRoleParamsSchema, getGroupParamsSchema } from '../validations/schemas.js';
import * as rolesController from '../controllers/rolesController.js';

const router = Router();

router.post('/assign', validate(assignRoleSchema), rolesController.assignRole);
router.post('/group', validate(assignGroupSchema), rolesController.assignGroup);
router.get('/group/:address', validateParams(getGroupParamsSchema), rolesController.getGroup);
router.get('/:address', validateParams(getRoleParamsSchema), rolesController.getRole);

export default router;
