import OrderRepository from '../repositories/orders.repository.js'
import UserRepository from '../repositories/user.repository.js'
import DeliveryRepository from '../repositories/delivery.repository.js'
import { ValidationError, OrderNotFoundError, UserNotFoundError, OrderLockedError } from '../errors/index.js'
import { USER_ROLES, DELIVERY_STATUS, HTTP_STATUS } from '../constants/index.js'
import logger from '../config/logger.js'

class OrderService {
    constructor(){
        this.orderRepository = new OrderRepository()
        this.userRepository = new UserRepository()
        this.deliveryRepository = new DeliveryRepository()
    }

    getPagination(query = {}) {
        const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
        const requestedLimit = Number.parseInt(query.limit, 10) || 20
        const limit = Math.min(100, Math.max(1, requestedLimit))
        return { page, limit, skip: (page - 1) * limit }
    }

    async findAll(query = {}){
        // Traducimos lo que viene por querystring a un filtro de base de datos
        const filter = {}
        if(query.customer) filter.customer = query.customer

        const { page, limit, skip } = this.getPagination(query)
        const [items, total] = await Promise.all([this.orderRepository.findAll(filter, { limit, skip }), this.orderRepository.count(filter)])
        return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } }
    }

    async getOrderById(id){
        const order = await this.orderRepository.findById(id)

        if(!order){
            logger.warning('Pedido no encontrado', { orderId: id })
            throw new OrderNotFoundError(id)
        }

        return order
    }

    async create(orderData){
        const { customer, deliveryAddress, items } = orderData

        if(!customer || !deliveryAddress || !items || items.length < 1){
            throw new ValidationError('Falta información requerida.', {
                required: ['customer', 'deliveryAddress', 'items']
            })
        }

        const invalidItem = items.some(
            (item) =>
                !item.name ||
                !item.quantity ||
                item.quantity < 1 ||
                item.price === undefined ||
                item.price < 0
        )

        if(invalidItem){
            throw new ValidationError('Todos los ítems deben tener nombre, cantidad y precio válidos.', { items })
        }

        const existentCustomer = await this.userRepository.findById(customer)

        if(!existentCustomer){
            throw new UserNotFoundError(customer)
        }

        if(existentCustomer.role !== USER_ROLES.CUSTOMER){
            throw new ValidationError('El usuario indicado no es un cliente.', {
                field: 'customer',
                role: existentCustomer.role
            })
        }

        // El total lo calcula el negocio. Nunca se confía en el valor que manda el cliente.
        const total = items.reduce((acc, item) => acc + item.price * item.quantity, 0)

        const order = await this.orderRepository.create({ customer, deliveryAddress, items, total })

        // Toda orden nace con su delivery en pending, si no queda huérfana
        await this.deliveryRepository.create({ order: order._id })
        logger.info('Pedido creado correctamente', { orderId: order._id.toString(), total })

        return this.orderRepository.findById(order._id)
    }

    async update(id, orderData){
        await this.getOrderById(id)

        const delivery = await this.deliveryRepository.findByOrder(id)

        // Una vez que salió a la calle, la orden ya no se toca
        if(delivery && delivery.status !== DELIVERY_STATUS.PENDING){
            throw new OrderLockedError()
        }

        // El cliente y el total no se pueden cambiar por body
        const { customer, total, ...allowedData } = orderData

        // Si cambian los ítems, hay que recalcular el total
        if(allowedData.items){
            if(allowedData.items.length < 1){
                throw new ValidationError('La orden debe tener al menos un ítem.')
            }
            allowedData.total = allowedData.items.reduce(
                (acc, item) => acc + item.price * item.quantity,
                0
            )
        }

        return this.orderRepository.update(id, allowedData)
    }

    async delete(id){
        await this.getOrderById(id)

        const delivery = await this.deliveryRepository.findByOrder(id)

        if(delivery && delivery.status !== DELIVERY_STATUS.PENDING){
            throw new OrderLockedError()
        }

        // Borramos primero la entrega para no dejar un delivery apuntando a la nada
        if(delivery){
            await this.deliveryRepository.delete(delivery._id)
        }

        return this.orderRepository.delete(id)
    }
}

export default OrderService
