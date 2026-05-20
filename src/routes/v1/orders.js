import { Router } from 'express';
import * as orderController from '../../controllers/orderController.js';
import { validateBody, validateParams } from '../../middleware/validate.js';
import {
  createOrderSchema,
  bulkOrderSchema,
  orderIdParamSchema,
  batchIdParamSchema,
} from '../../validators/orderValidators.js';

const router = Router();

router.get('/couriers', orderController.listCouriers);
router.post('/', validateBody(createOrderSchema), orderController.createOrder);
router.post('/bulk', validateBody(bulkOrderSchema), orderController.bulkCreateOrders);
router.get('/bulk/:batch_id', validateParams(batchIdParamSchema), orderController.getBulkBatch);
router.get('/:order_id', validateParams(orderIdParamSchema), orderController.getOrder);
router.get('/:order_id/track', validateParams(orderIdParamSchema), orderController.trackOrder);
router.post('/:order_id/cancel', validateParams(orderIdParamSchema), orderController.cancelOrder);

export default router;
