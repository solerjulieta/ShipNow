import { Router } from 'express'
import userRoutes from './user.routes.js'
import productRoutes from './product.routes.js'
import orderRoutes from './order.routes.js'
import deliveryRoutes from './delivery.routes.js'
import mockRoutes from './mock.routes.js'
import loggerRoutes from './logger.routes.js'
import { config } from '../config/index.js'

const router = Router()

router.use('/user', userRoutes)
router.use('/products', productRoutes)
router.use('/orders', orderRoutes)
router.use('/deliveries', deliveryRoutes)
// Mocks (incluida la inserción) y logger-test sólo están disponibles fuera de producción.
if (config.nodeEnv !== 'production') {
    router.use('/mocks', mockRoutes)
    router.use('/logger-test', loggerRoutes)
}

export default router