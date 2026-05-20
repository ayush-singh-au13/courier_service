import Joi from 'joi';
import { config } from '../config/index.js';
import { listSupportedCouriers } from '../couriers/index.js';

const addressSchema = Joi.object({
  name: Joi.string().required(),
  mobile: Joi.alternatives().try(Joi.string(), Joi.number()).required(),
  email: Joi.string().email().optional(),
  address: Joi.string().required(),
  city: Joi.string().required(),
  state: Joi.string().required(),
  pincode: Joi.alternatives().try(Joi.string(), Joi.number()).required(),
  country: Joi.string().default('INDIA'),
  address_type: Joi.string().optional(),
});

const orderBodySchema = Joi.object({
  courier_partner: Joi.string()
    .valid(...listSupportedCouriers())
    .required()
    .messages({
      'any.only': `courier_partner must be one of: ${listSupportedCouriers().join(', ')}`,
    }),
  order_id: Joi.string().required(),
  service: Joi.object({
    type: Joi.string().valid('SDD', 'NDD', 'EXPRESS').default('SDD'),
  }).default({ type: 'SDD' }),
  shipper: addressSchema.required(),
  consignee: addressSchema.required(),
  return_address: addressSchema.optional(),
  package: Joi.object({
    weight: Joi.number().positive().required(),
    length: Joi.number().positive().default(10),
    width: Joi.number().positive().default(10),
    height: Joi.number().positive().default(10),
    pieces: Joi.number().integer().min(1).default(1),
    quantity: Joi.number().integer().min(1).default(1),
    description: Joi.string().default('General Goods'),
  }).required(),
  payment: Joi.object({
    mode: Joi.string().valid('COD', 'PPD').default('PPD'),
    cod_amount: Joi.number().min(0).default(0),
    declared_value: Joi.number().min(0).required(),
  }).required(),
  invoice: Joi.object({
    number: Joi.string().optional(),
    date: Joi.string().isoDate().optional(),
    value: Joi.number().min(0).optional(),
  }).optional(),
});

export const createOrderSchema = orderBodySchema;

export const bulkOrderSchema = Joi.object({
  orders: Joi.array()
    .items(orderBodySchema)
    .min(1)
    .max(config.bulk.maxOrders)
    .unique('order_id')
    .required()
    .messages({
      'array.unique': 'Duplicate order_id in bulk request',
      'array.max': `Maximum ${config.bulk.maxOrders} orders per bulk request`,
    }),
});

export const orderIdParamSchema = Joi.object({
  order_id: Joi.string().required(),
});

export const batchIdParamSchema = Joi.object({
  batch_id: Joi.string().uuid().required(),
});
