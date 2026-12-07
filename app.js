import express from 'express'
import cors from 'cors'
import routes from './src/routes/index.routes.js'
import { errorHandler } from './src/middlewares/errorHandler.js'
import { notFound } from './src/middlewares/notFound.js'
import swaggerUi from 'swagger-ui-express'
//import { swaggerSpecs } from './src/docs/swagger.config.js'
import swaggerSpec from './src/config/swagger.js'
import { config } from './src/config/index.js'

const app = express()

app.use(cors())
app.use(express.json({ limit: config.bodyLimit }))
app.use(express.urlencoded({ extended: true, limit: config.bodyLimit }))

app.get('/api/health', (_req, res) => res.status(200).json({
    status: 'ok',
    environment: config.nodeEnv,
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString()
}))

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec))
app.use('/api', routes)

app.use(notFound)
app.use(errorHandler)

export default app