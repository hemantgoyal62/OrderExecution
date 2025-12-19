const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'

export interface OrderRequest {
  tokenIn: string
  tokenOut: string
  amount: number
  orderType?: 'market' | 'limit' | 'sniper'
  limitPrice?: number
  targetToken?: string
  launchTime?: number
}

export interface OrderResponse {
  orderId: string
  status: string
  wsUrl: string
}

export interface Order {
  id: string
  order_type: string
  token_in: string
  token_out: string
  amount: number
  limit_price?: number
  target_token?: string
  status: string
  created_at: string
  updated_at: string
  completed_at?: string
  dex?: string
  tx_hash?: string
  executed_price?: number
  error_message?: string
  attempts: number
  max_attempts: number
}

export interface OrderHistoryResponse {
  orders: Order[]
  pagination: {
    total: number
    limit: number
    offset: number
    hasMore: boolean
  }
}

export interface OrderFailure {
  id: number
  order_id: string
  attempt: number
  max_attempts: number
  error_message: string
  error_step?: string
  retryable: boolean
  error_stack?: string
  occurred_at: string
  order_data: any
}

export const api = {
  async createOrder(order: OrderRequest): Promise<OrderResponse> {
    const response = await fetch(`${API_BASE}/orders/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(order),
    })

    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || 'Failed to create order')
    }

    return response.json()
  },

  async getOrder(orderId: string): Promise<Order> {
    const response = await fetch(`${API_BASE}/orders/${orderId}`)
    
    if (!response.ok) {
      if (response.status === 404) {
        throw new Error('Order not found')
      }
      throw new Error('Failed to fetch order')
    }

    return response.json()
  },

  async getOrderHistory(params?: {
    limit?: number
    offset?: number
    status?: string
    orderType?: string
    startDate?: string
    endDate?: string
  }): Promise<OrderHistoryResponse> {
    const queryParams = new URLSearchParams()
    
    if (params?.limit) queryParams.append('limit', params.limit.toString())
    if (params?.offset) queryParams.append('offset', params.offset.toString())
    if (params?.status) queryParams.append('status', params.status)
    if (params?.orderType) queryParams.append('orderType', params.orderType)
    if (params?.startDate) queryParams.append('startDate', params.startDate)
    if (params?.endDate) queryParams.append('endDate', params.endDate)

    const response = await fetch(`${API_BASE}/orders?${queryParams.toString()}`)
    
    if (!response.ok) {
      throw new Error('Failed to fetch order history')
    }

    return response.json()
  },

  async getOrderFailures(orderId: string): Promise<OrderFailure[]> {
    const response = await fetch(`${API_BASE}/orders/${orderId}/failures`)
    
    if (!response.ok) {
      throw new Error('Failed to fetch order failures')
    }

    const data = await response.json()
    return data.failures || []
  },
}

