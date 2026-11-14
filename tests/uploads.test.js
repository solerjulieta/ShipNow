import { expect } from 'chai'
import request from 'supertest'
import fs from 'node:fs/promises'
import app from '../app.js'
import { cleanDatabase, createCustomer, createOrder } from './helpers.js'

const pdf = Buffer.from('%PDF-1.4 test document')

describe('Carga de documentos y comprobantes', function(){
    beforeEach(cleanDatabase)

    it('POST /api/user/:uid/documents guarda metadatos y asocia el documento', async function(){
        const user = await createCustomer()
        const res = await request(app)
            .post(`/api/user/${user._id}/documents`)
            .field('documentType', 'identity')
            .attach('document', pdf, { filename: 'dni.pdf', contentType: 'application/pdf' })
            .expect(200)

        expect(res.body.status).to.equal('success')
        expect(res.body.data.documents).to.have.length(1)
        expect(res.body.data.documents[0]).to.include({
            originalName: 'dni.pdf',
            documentType: 'identity',
            mimeType: 'application/pdf',
            size: pdf.length
        })
        expect(res.body.data.documents[0].path).to.match(/^uploads\/documents\//)
        await fs.unlink(res.body.data.documents[0].path).catch(() => {})
    })

    it('rechaza la carga cuando falta el archivo', async function(){
        const user = await createCustomer()
        const res = await request(app)
            .post(`/api/user/${user._id}/documents`)
            .field('documentType', 'identity')
            .expect(400)
        expect(res.body).to.include({ status: 'error', code: 'FILE_REQUIRED' })
    })

    it('rechaza un tipo de documento inválido', async function(){
        const user = await createCustomer()
        const res = await request(app)
            .post(`/api/user/${user._id}/documents`)
            .field('documentType', 'passport')
            .attach('document', pdf, { filename: 'passport.pdf', contentType: 'application/pdf' })
            .expect(400)
        expect(res.body).to.include({ status: 'error', code: 'DOCUMENT_TYPE_INVALID' })
    })

    it('rechaza el comprobante si la entrega no existe', async function(){
        const res = await request(app)
            .post('/api/deliveries/507f1f77bcf86cd799439011/proof')
            .attach('proof', pdf, { filename: 'comprobante.pdf', contentType: 'application/pdf' })
            .expect(404)
        expect(res.body).to.include({ status: 'error', code: 'DELIVERY_NOT_FOUND' })
    })

    it('guarda y asocia un comprobante a una entrega existente', async function(){
        const customer = await createCustomer()
        const { delivery } = await createOrder(customer._id)
        const res = await request(app)
            .post(`/api/deliveries/${delivery._id}/proof`)
            .attach('proof', pdf, { filename: 'entrega.pdf', contentType: 'application/pdf' })
            .expect(200)
        expect(res.body.status).to.equal('success')
        expect(res.body.data.proofs).to.have.length(1)
        expect(res.body.data.proofs[0].originalName).to.equal('entrega.pdf')
        await fs.unlink(res.body.data.proofs[0].path).catch(() => {})
    })
})