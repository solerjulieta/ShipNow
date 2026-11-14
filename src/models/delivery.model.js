import mongoose from 'mongoose'
import { DELIVERY_STATUS, DELIVERY_PRIORITY } from '../constants/index.js'

const deliverySchema = new mongoose.Schema(
    {
        order: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Order',
            required: [true, 'El pedido es requerido.'],
            unique: true
        },
        driver: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null
        },
        status: {
            type: String,
            enum: Object.values(DELIVERY_STATUS),
            default: DELIVERY_STATUS.PENDING
        },
        priority: {
            type: String,
            enum: Object.values(DELIVERY_PRIORITY),
            default: DELIVERY_PRIORITY.NORMAL
        },
        assignedAt: {
            type: Date,
            default: null
        },
        deliveredAt: {
            type: Date,
            default: null
        },
        proofs: {
            type: [{
                originalName: { type: String, required: true },
                generatedName: { type: String, required: true },
                path: { type: String, required: true },
                mimeType: { type: String, required: true },
                size: { type: Number, required: true },
                uploadedAt: { type: Date, default: Date.now }
            }],
            default: []
        }
    }, 
    { timestamps: true } 
)

export default mongoose.model('Delivery', deliverySchema)