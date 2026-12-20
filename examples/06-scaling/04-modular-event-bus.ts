import { isMain } from '../_shared/is-main.js'

export type DomainEvents = {
  'order.placed': { orderId: string; userId: string; totalAmount: number }
}

/**
 * Typed Domain Event Bus trong kiến trúc Modular Monolith:
 * Module Orders không import trực tiếp Notifications hay Analytics —
 * chỉ phát sự kiện (emit) để các module khác tự đăng ký lắng nghe (on).
 */
export class DomainEventBus<TEvents extends Record<string, unknown>> {
  private readonly listeners = new Map<keyof TEvents, Array<(payload: never) => void>>()

  on<K extends keyof TEvents>(event: K, handler: (payload: TEvents[K]) => void): void {
    const list = this.listeners.get(event) ?? []
    list.push(handler as (payload: never) => void)
    this.listeners.set(event, list)
  }

  emit<K extends keyof TEvents>(event: K, payload: TEvents[K]): void {
    const list = this.listeners.get(event) ?? []
    for (const handler of list) {
      ;(handler as (p: TEvents[K]) => void)(payload)
    }
  }
}

export function createModularOrderFlow() {
  const bus = new DomainEventBus<DomainEvents>()
  const sentEmails: string[] = []
  const analyticsEvents: string[] = []

  // Module 1: Notifications (chỉ nghe event, không phụ thuộc Orders)
  bus.on('order.placed', (e) => {
    sentEmails.push(`Email xác nhận đơn ${e.orderId} gửi tới ${e.userId}`)
  })

  // Module 2: Analytics
  bus.on('order.placed', (e) => {
    analyticsEvents.push(`revenue:${e.totalAmount}`)
  })

  // Module 3: Orders
  function placeOrder(userId: string, totalAmount: number) {
    const orderId = `ORD-${Date.now()}`
    bus.emit('order.placed', { orderId, userId, totalAmount })
    return { orderId, userId, totalAmount }
  }

  return { placeOrder, sentEmails, analyticsEvents }
}

if (isMain(import.meta.url)) {
  const flow = createModularOrderFlow()
  const order = flow.placeOrder('user-42', 450_000)
  console.log('Order created:', order)
  console.log('Notifications:', flow.sentEmails)
  console.log('Analytics:', flow.analyticsEvents)
}
