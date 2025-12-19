export interface OrderStatusUpdate {
  orderId: string
  status: 'pending' | 'routing' | 'building' | 'submitted' | 'confirmed' | 'failed'
  dex?: string
  txHash?: string
  executedPrice?: number
  error?: string
  retry?: {
    attempt: number
    maxAttempts: number
    delayMs?: number
    error?: string
  }
  message?: string
  attempts?: number
  maxAttempts?: number
  final?: boolean
}

export type StatusUpdateCallback = (update: OrderStatusUpdate) => void

class WebSocketService {
  private connections: Map<string, WebSocket> = new Map()
  private callbacks: Map<string, Set<StatusUpdateCallback>> = new Map()

  connect(orderId: string, wsUrl: string): void {
    // If already connected, don't reconnect
    if (this.connections.has(orderId)) {
      return
    }

    try {
      const ws = new WebSocket(wsUrl)

      ws.onopen = () => {
        console.log(`WebSocket connected for order ${orderId}`)
      }

      ws.onmessage = (event) => {
        try {
          const update: OrderStatusUpdate = JSON.parse(event.data)
          this.notifyCallbacks(orderId, update)
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error)
        }
      }

      ws.onerror = (error) => {
        console.error(`WebSocket error for order ${orderId}:`, error)
      }

      ws.onclose = () => {
        console.log(`WebSocket closed for order ${orderId}`)
        this.connections.delete(orderId)
      }

      this.connections.set(orderId, ws)
    } catch (error) {
      console.error(`Failed to connect WebSocket for order ${orderId}:`, error)
    }
  }

  subscribe(orderId: string, callback: StatusUpdateCallback): () => void {
    if (!this.callbacks.has(orderId)) {
      this.callbacks.set(orderId, new Set())
    }
    this.callbacks.get(orderId)!.add(callback)

    // Return unsubscribe function
    return () => {
      const callbacks = this.callbacks.get(orderId)
      if (callbacks) {
        callbacks.delete(callback)
        if (callbacks.size === 0) {
          this.callbacks.delete(orderId)
        }
      }
    }
  }

  private notifyCallbacks(orderId: string, update: OrderStatusUpdate): void {
    const callbacks = this.callbacks.get(orderId)
    if (callbacks) {
      callbacks.forEach(callback => callback(update))
    }
  }

  disconnect(orderId: string): void {
    const ws = this.connections.get(orderId)
    if (ws) {
      ws.close()
      this.connections.delete(orderId)
    }
    this.callbacks.delete(orderId)
  }

  disconnectAll(): void {
    this.connections.forEach((ws) => ws.close())
    this.connections.clear()
    this.callbacks.clear()
  }
}

export const wsService = new WebSocketService()

