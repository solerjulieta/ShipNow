import { Router } from 'express'
import { uploadProof } from '../middlewares/upload.middleware.js'
import {
    getDeliveries,
    getDeliveryById,
    assignDriver,
    updateStatus,
    updatePriority,
    getDeliveriesByDriver,
    uploadDeliveryProof
} from '../controllers/delivery.controller.js'

const router = Router()

router.get('/', getDeliveries)
router.get('/driver/:driverId', getDeliveriesByDriver)
router.post('/:did/proof', uploadProof, uploadDeliveryProof)
router.get('/:did', getDeliveryById)
router.patch('/:did/assign', assignDriver)
router.patch('/:did/status', updateStatus)
router.patch('/:did/priority', updatePriority)

export default router