import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Order } from '../services/api'

export default function ActiveOrders() {
  const [activeOrders, setActiveOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Determine WebSocket URL based on environment
    const getWebSocketUrl = () => {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api'
      const wsProtocol = apiUrl.startsWith('https') ? 'wss' : 'ws'
      const wsBase = apiUrl.replace('http://', '').replace('https://', '').replace('/api', '')
      return `${wsProtocol}://${wsBase}/api/orders/active/stream`
    }
    
    const wsUrl = getWebSocketUrl()
    const ws = new WebSocket(wsUrl)

    ws.onopen = () => {
      console.log('Connected to active orders stream')
      setLoading(false)
    }

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'active_orders') {
          setActiveOrders(data.orders || [])
          setError(null)
        } else if (data.type === 'error') {
          setError(data.message)
        }
      } catch (err) {
        console.error('Failed to parse active orders message:', err)
      }
    }

    ws.onerror = (err) => {
      console.error('Active orders WebSocket error:', err)
      setError('Failed to connect to active orders stream')
      setLoading(false)
    }

    ws.onclose = () => {
      console.log('Active orders WebSocket closed')
      // Attempt to reconnect after 3 seconds
      setTimeout(() => {
        setLoading(true)
      }, 3000)
    }

    return () => {
      ws.close()
    }
  }, [])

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

  if (loading) {
    return (
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Active Orders</h2>
        <div className="text-center py-8">
          <div className="animate-pulse text-gray-500">Loading active orders...</div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-white shadow rounded-lg p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Active Orders</h2>
        <div className="text-center py-8">
          <div className="text-red-600">{error}</div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold text-gray-900">Active Orders</h2>
        <span className="text-sm text-gray-500">
          {activeOrders.length} {activeOrders.length === 1 ? 'order' : 'orders'}
        </span>
      </div>

      {activeOrders.length === 0 ? (
        <div className="text-center py-8">
          <div className="text-gray-500">No active orders</div>
          <p className="text-sm text-gray-400 mt-2">All orders have been completed</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Order ID
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Type
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Pair
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Quantity
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Created
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {activeOrders.map((order) => (
                <tr key={order.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="text-sm font-mono text-gray-900">
                      {order.id.substring(0, 8)}...
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="text-sm text-gray-900 capitalize">{order.order_type}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {order.token_in} → {order.token_out}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{order.amount}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span
                      className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusColor(
                        order.status
                      )}`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                    {new Date(order.created_at).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                    <Link
                      to={`/orders/${order.id}`}
                      className="text-primary-600 hover:text-primary-900"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

