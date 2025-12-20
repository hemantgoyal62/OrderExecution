import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { api, Order } from '../services/api'
import { wsService, OrderStatusUpdate } from '../services/websocket'

interface OrderStatusProps {
  orderId?: string // Optional prop to override URL param
}

export default function OrderStatus({ orderId: propOrderId }: OrderStatusProps = {}) {
  const { orderId: urlOrderId } = useParams<{ orderId: string }>()
  const orderId = propOrderId || urlOrderId
  const [order, setOrder] = useState<Order | null>(null)
  const [statusUpdate, setStatusUpdate] = useState<OrderStatusUpdate | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!orderId) return

    // Fetch initial order data
    api.getOrder(orderId)
      .then(setOrder)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))

    // Subscribe to WebSocket updates
    // Determine WebSocket URL based on environment
    const getWebSocketUrl = () => {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
      const wsProtocol = apiUrl.startsWith('https') ? 'wss' : 'ws'
      const wsBase = apiUrl.replace('http://', '').replace('https://', '').replace('/api', '')
      return `${wsProtocol}://${wsBase}/api/orders/status/${orderId}`
    }
    
    const wsUrl = getWebSocketUrl()
    wsService.connect(orderId, wsUrl)

    const unsubscribe = wsService.subscribe(orderId, (update) => {
      setStatusUpdate(update)
      // Refresh order data when status changes
      api.getOrder(orderId)
        .then(setOrder)
        .catch(console.error)
    })

    return () => {
      unsubscribe()
      wsService.disconnect(orderId)
    }
  }, [orderId])

  if (loading) {
    return (
      <div className="bg-white shadow rounded-lg p-6">
        <div className="animate-pulse">Loading order status...</div>
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="bg-white shadow rounded-lg p-6">
        <div className="text-red-600">{error || 'Order not found'}</div>
      </div>
    )
  }

  const currentStatus = statusUpdate?.status || order.status
  const displayOrder = statusUpdate ? { ...order, status: currentStatus } : order

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800'
      case 'routing':
        return 'bg-blue-100 text-blue-800'
      case 'building':
        return 'bg-purple-100 text-purple-800'
      case 'submitted':
        return 'bg-indigo-100 text-indigo-800'
      case 'confirmed':
        return 'bg-green-100 text-green-800'
      case 'failed':
        return 'bg-red-100 text-red-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const statusSteps = ['pending', 'routing', 'building', 'submitted', 'confirmed']
  const currentStepIndex = statusSteps.indexOf(currentStatus)

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-semibold text-gray-900">Order Status</h2>
        <Link
          to="/history"
          className="text-primary-600 hover:text-primary-700 text-sm font-medium"
        >
          ← Back to History
        </Link>
      </div>

      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-600">Order ID</span>
          <span className="text-sm font-mono text-gray-900">{displayOrder.id}</span>
        </div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-600">Type</span>
          <span className="text-sm font-medium text-gray-900 capitalize">{displayOrder.order_type}</span>
        </div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-600">Status</span>
          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(currentStatus)}`}>
            {currentStatus.toUpperCase()}
          </span>
        </div>
      </div>

      {/* Status Progress */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          {statusSteps.map((step, index) => (
            <div key={step} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold ${
                    index <= currentStepIndex
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-200 text-gray-500'
                  }`}
                >
                  {index + 1}
                </div>
                <span className="text-xs mt-1 text-gray-600 capitalize">{step}</span>
              </div>
              {index < statusSteps.length - 1 && (
                <div
                  className={`h-1 flex-1 mx-2 ${
                    index < currentStepIndex ? 'bg-primary-600' : 'bg-gray-200'
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Order Details */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-gray-50 p-4 rounded-lg">
          <div className="text-sm text-gray-600 mb-1">Token In</div>
          <div className="text-lg font-semibold text-gray-900">{displayOrder.token_in}</div>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg">
          <div className="text-sm text-gray-600 mb-1">Token Out</div>
          <div className="text-lg font-semibold text-gray-900">{displayOrder.token_out}</div>
        </div>
        <div className="bg-gray-50 p-4 rounded-lg">
          <div className="text-sm text-gray-600 mb-1">Quantity</div>
          <div className="text-lg font-semibold text-gray-900">{displayOrder.amount}</div>
        </div>
        {displayOrder.executed_price && (
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="text-sm text-gray-600 mb-1">Executed Price</div>
            <div className="text-lg font-semibold text-gray-900">
              {displayOrder?.executed_price ? displayOrder?.executed_price?.toFixed(4): '-'}
            </div>
          </div>
        )}
      </div>

      {/* Execution Details */}
      {displayOrder.dex && (
        <div className="mb-4 p-4 bg-primary-50 rounded-lg">
          <div className="text-sm font-medium text-primary-900 mb-2">Execution Details</div>
          <div className="text-sm text-primary-700">
            <div>DEX: <span className="font-semibold capitalize">{displayOrder.dex}</span></div>
            {displayOrder.tx_hash && (
              <div className="mt-1">
                TX Hash: <span className="font-mono text-xs">{displayOrder.tx_hash}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Retry Information */}
      {statusUpdate?.retry && (
        <div className="mb-4 p-4 bg-yellow-50 rounded-lg">
          <div className="text-sm font-medium text-yellow-900 mb-1">Retry Information</div>
          <div className="text-sm text-yellow-700">
            Attempt {statusUpdate.retry.attempt} of {statusUpdate.retry.maxAttempts}
            {statusUpdate.retry.delayMs && (
              <span className="ml-2">
                (Retrying in {Math.round(statusUpdate.retry.delayMs / 1000)}s)
              </span>
            )}
          </div>
          {statusUpdate.retry.error && (
            <div className="mt-2 text-xs text-yellow-600">{statusUpdate.retry.error}</div>
          )}
        </div>
      )}

      {/* Error Message */}
      {displayOrder.error_message && (
        <div className="p-4 bg-red-50 rounded-lg">
          <div className="text-sm font-medium text-red-900 mb-1">Error</div>
          <div className="text-sm text-red-700">{displayOrder.error_message}</div>
        </div>
      )}

      {/* Timestamps */}
      <div className="mt-6 pt-6 border-t border-gray-200">
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-gray-600">Created:</span>
            <span className="ml-2 text-gray-900">
              {new Date(displayOrder.created_at).toLocaleString()}
            </span>
          </div>
          {displayOrder.completed_at && (
            <div>
              <span className="text-gray-600">Completed:</span>
              <span className="ml-2 text-gray-900">
                {new Date(displayOrder.completed_at).toLocaleString()}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

