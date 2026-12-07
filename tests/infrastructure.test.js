import { expect } from 'chai'
import request from 'supertest'
import app from '../app.js'
import swaggerSpec from '../src/config/swagger.js'

describe('Infraestructura', function(){
    it('GET /api/logger-test ejecuta el logger y devuelve el resumen esperado', async function () {
        const res = await request(app).get('/api/logger-test').expect(200)
        expect(res.body).to.include({ status: 'success', message: 'Se generaron registros de prueba en todos los niveles.', logsDirectory: 'logs/' })
        expect(res.body.levels).to.deep.equal(['debug', 'http', 'info', 'warning', 'error', 'fatal'])
    })

    it('POST /api/logger-test devuelve 404 porque el endpoint sólo admite GET', async function () {
        const res = await request(app).post('/api/logger-test').expect(404)
        expect(res.body).to.include({ status: 'error', code: 'ROUTE_NOT_FOUND', message: 'La ruta solicitada no existe.' })
        expect(res.body.details).to.include({ method: 'POST', path: '/api/logger-test' })
    })


    it('GET /api/health devuelve estado y la clave environment documentada', async function () {
        const res = await request(app).get('/api/health').expect(200)
        expect(res.body).to.include({ status: 'ok', environment: 'test' })
        expect(res.body).to.have.property('uptime').that.is.a('number')
        expect(res.body).to.have.property('timestamp').that.is.a('string')
        expect(res.body).not.to.have.property('enviroment')
    })

    it('GET /api/docs expone Swagger UI', async function () {
        const res = await request(app).get('/api/docs/').expect(200)
        expect(res.text).to.include('swagger-ui')
    })

    it('la especificación Swagger incluye health check y logger en las rutas reales', function () {
        expect(swaggerSpec.paths).to.have.property('/health')
        expect(swaggerSpec.paths).to.have.property('/logger-test')
        expect(swaggerSpec.paths).not.to.have.property('/loggerTest')
    })

    it('una ruta inexistente devuelve 404 con formato de error', async function () {
        const res = await request(app).get('/api/no-existe').expect(404)
        expect(res.body).to.include({ status: 'error', code: 'ROUTE_NOT_FOUND', message: 'La ruta solicitada no existe.' })
        expect(res.body.details).to.include({ method: 'GET', path: '/api/no-existe' })
    })
})