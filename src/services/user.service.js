import bcrypt from 'bcryptjs'
import fs from 'node:fs/promises'
import logger from '../config/logger.js'
import { DOCUMENT_TYPES } from '../middlewares/upload.middleware.js'
import { FileRequiredError, InvalidDocumentTypeError, FileSaveError } from '../errors/index.js'
import UserRepository from '../repositories/user.repository.js'
import { ValidationError, UserNotFoundError, DuplicateEmailError, InvalidCredentialsError } from '../errors/index.js'
import { USER_ROLES, HTTP_STATUS } from '../constants/index.js'

class UserService {
    constructor(){
        this.userRepository = new UserRepository()
    }

    getPagination(query = {}) {
        const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
        const requestedLimit = Number.parseInt(query.limit, 10) || 20
        const limit = Math.min(100, Math.max(1, requestedLimit))
        return { page, limit, skip: (page - 1) * limit }
    }    

    async findAll(query = {}){
        const filter = {}
        if(query.role) filter.role = query.role

        const { page, limit, skip } = this.getPagination(query)
        const [items, total] = await Promise.all([this.userRepository.findAll(filter, { limit, skip }), this.userRepository.count(filter)])
        return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
    }

    async getUserById(id){
        const user = await this.userRepository.findById(id)

        if(!user){
            throw new UserNotFoundError(id)
        }

        return user
    }

    async create(userData){
        const { firstName, lastName, email, password } = userData

        if(!firstName || !lastName || !email || !password){
            throw new ValidationError('Falta información requerida.', {
                required: ['firstName', 'lastName', 'email', 'password']
            })
        }

        if(password.length < 8){
            throw new ValidationError('La contraseña debe tener al menos 8 caracteres.')
        }

        const existentUser = await this.userRepository.findByEmail(email)

        if(existentUser){
            throw new DuplicateEmailError(email)
        }

        // Si mandan un rol que no existe, cae en customer
        const role = Object.values(USER_ROLES).includes(userData.role)
            ? userData.role
            : USER_ROLES.CUSTOMER

        // La contraseña nunca se guarda en texto plano
        const hashedPassword = await bcrypt.hash(password, 10)

        return this.userRepository.create({
            firstName,
            lastName,
            email,
            password: hashedPassword,
            role
        })
    }

    async update(id, userData){
        await this.getUserById(id)

        const { email, password, ...allowedData } = userData

        if(email){
            const existentUser = await this.userRepository.findByEmail(email)

            // Si el email ya está tomado por OTRO usuario, error
            if(existentUser && existentUser._id.toString() !== id){
                throw new DuplicateEmailError(email)
            }

            allowedData.email = email
        }

        if(password){
            if(password.length < 8){
                throw new ValidationError('La contraseña debe tener al menos 8 caracteres.')
            }
            allowedData.password = await bcrypt.hash(password, 10)
        }

        return this.userRepository.update(id, allowedData)
    }

    async addDocument(id, file, documentType){
        try { await this.getUserById(id) } catch(error) { if(file?.path) await fs.unlink(file.path).catch(() => {}); throw error }
        if(!file) throw new FileRequiredError()
        if(!DOCUMENT_TYPES.includes(documentType)){
            await fs.unlink(file.path).catch(() => {})
            throw new InvalidDocumentTypeError(documentType, DOCUMENT_TYPES)
        }
        const metadata = {
            originalName: file.originalname,
            generatedName: file.filename,
            path: `uploads/documents/${file.filename}`,
            mimeType: file.mimetype,
            size: file.size,
            documentType,
            uploadedAt: new Date()
        }
        try {
            const updatedUser = await this.userRepository.addDocument(id, metadata)
            if(!updatedUser) throw new Error('No se pudo actualizar el usuario.')
            logger.info('Documento asociado a usuario', { userId: id, originalName: file.originalname, documentType })
            return updatedUser
        } catch(error) {
            await fs.unlink(file.path).catch(() => {})
            logger.error('Error al registrar documento de usuario', { userId: id, error: error.message })
            throw new FileSaveError()
        }
    }    

    async delete(id){
        await this.getUserById(id)
        return this.userRepository.delete(id)
    }

    // Base para cuando agreguemos JWT en el próximo módulo
    async login(email, password){
        if(!email || !password){
            throw new ValidationError('Email y contraseña son requeridos.', {
                required: ['email', 'password']
            })
        }

        const user = await this.userRepository.findByEmailWithPassword(email)

        if(!user){
            throw new InvalidCredentialsError()
        }

        const isValidPassword = await bcrypt.compare(password, user.password)

        if(!isValidPassword){
            throw new InvalidCredentialsError()
        }

        return this.userRepository.findById(user._id)
    }
}

export default UserService
