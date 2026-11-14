import { Router } from 'express'
import { uploadDocument } from '../middlewares/upload.middleware.js'
import {
    getUsers,
    getUserById,
    createUser,
    updateUser,
    deleteUser,
    login,
    uploadUserDocument
} from '../controllers/user.controller.js'

const router = Router()

router.get('/', getUsers)
router.post('/login', login)
router.post('/:uid/documents', uploadDocument, uploadUserDocument)
router.get('/:uid', getUserById)
router.post('/', createUser)
router.put('/:uid', updateUser)
router.delete('/:uid', deleteUser)

export default router