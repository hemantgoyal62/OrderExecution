import { useState } from 'react'
import { api, OrderRequest } from '../services/api'
import { wsService } from '../services/websocket'

interface OrderFormProps {
  onOrderCreated: (orderId: string) => void
}

export default function OrderForm({ onOrderCreated }: OrderFormProps) {
  const [formData, setFormData] = useState<OrderRequest>({
    tokenIn: '',
    tokenOut: '',
    amount: 0,
    orderType: 'market',
    limitPrice: undefined,
    targetToken: undefined,
    launchTime: undefined,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      // Validate form
      if (!formData.tokenIn || !formData.tokenOut || formData.amount <= 0) {
        throw new Error('Please fill in all required fields')
      }

      if (formData.orderType === 'limit' && !formData.limitPrice) {
        throw new Error('Limit price is required for limit orders')
      }

      if (formData.orderType === 'sniper' && !formData.targetToken) {
        throw new Error('Target token is required for sniper orders')
      }

      // Create order
      const response = await api.createOrder(formData)

      // Connect WebSocket for real-time updates
      const wsUrl = response.wsUrl || `ws://localhost:3000/api/orders/status/${response.orderId}`
      wsService.connect(response.orderId, wsUrl)

      onOrderCreated(response.orderId)
      
      // Reset form
      setFormData({
        tokenIn: '',
        tokenOut: '',
        amount: 0,
        orderType: 'market',
        limitPrice: undefined,
        targetToken: undefined,
        launchTime: undefined,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create order')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="bg-white shadow rounded-lg p-6">
      <h2 className="text-xl font-semibold text-gray-900 mb-4">Create New Order</h2>
      
      {error && (
        <div className="mb-4 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Token In
            </label>
            <input
              type="text"
              value={formData.tokenIn}
              onChange={(e) => setFormData({ ...formData, tokenIn: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., SOL"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Token Out
            </label>
            <input
              type="text"
              value={formData.tokenOut}
              onChange={(e) => setFormData({ ...formData, tokenOut: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., USDC"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Quantity
          </label>
          <input
            type="number"
            step="0.00000001"
            value={formData.amount || ''}
            onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
            placeholder="0.0"
            required
            min="0"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Order Type
          </label>
          <select
            value={formData.orderType}
            onChange={(e) => setFormData({ ...formData, orderType: e.target.value as any })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="market">Market Order</option>
            <option value="limit">Limit Order</option>
            <option value="sniper">Sniper Order</option>
          </select>
        </div>

        {formData.orderType === 'limit' && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Limit Price
            </label>
            <input
              type="number"
              step="0.00000001"
              value={formData.limitPrice || ''}
              onChange={(e) => setFormData({ ...formData, limitPrice: parseFloat(e.target.value) || undefined })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
              placeholder="0.0"
              required
            />
          </div>
        )}

        {formData.orderType === 'sniper' && (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Target Token
              </label>
              <input
                type="text"
                value={formData.targetToken || ''}
                onChange={(e) => setFormData({ ...formData, targetToken: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                placeholder="Token address"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Launch Time (Optional)
              </label>
              <input
                type="number"
                value={formData.launchTime || ''}
                onChange={(e) => setFormData({ ...formData, launchTime: parseInt(e.target.value) || undefined })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
                placeholder="Unix timestamp"
              />
            </div>
          </>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-primary-600 text-white py-2 px-4 rounded-md hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Creating Order...' : 'Create Order'}
        </button>
      </form>
    </div>
  )
}

