import dotenv from 'dotenv'

dotenv.config()

const requiredEnvVars = ['PORT', 'NODE_ENV', 'MONGODB_URI', 'JWT_SECRET']
for (const name of requiredEnvVars) {
    if (!process.env[name]?.trim()) throw new Error(`Falta configurar la variable de entorno requerida: ${name}`)
}
const port = Number(process.env.PORT)
if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('La variable PORT debe ser un puerto entero entre 0 y 65535.')
if (!['development', 'test', 'production'].includes(process.env.NODE_ENV)) throw new Error('NODE_ENV debe ser development, test o production.')

const uploadMaxFileSize = Number(process.env.UPLOAD_MAX_FILE_SIZE || 5 * 1024 * 1024)
if (!Number.isInteger(uploadMaxFileSize) || uploadMaxFileSize <= 0) {
    throw new Error('UPLOAD_MAX_FILE_SIZE debe ser un entero positivo expresado en bytes.')
}

export const config = Object.freeze({
    port,
    mongoUri: process.env.MONGODB_URI,
    jwtSecret: process.env.JWT_SECRET,
    nodeEnv: process.env.NODE_ENV,
    logLevel: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
    externalServiceUrl: process.env.EXTERNAL_SERVICE_URL || '',
    uploadsDir: process.env.UPLOADS_DIR || '/tmp/shipnow-uploads',
    uploadMaxFileSize,
    bodyLimit: process.env.BODY_LIMIT || '1mb'
})

export default config