import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import OrderForm from '../components/OrderForm'
import OrderStatus from '../components/OrderStatus'
import ActiveOrders from '../components/ActiveOrders'

export default function Dashboard() {
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null)
  const navigate = useNavigate()

  const handleOrderCreated = (orderId: string) => {
    setActiveOrderId(orderId)
    // Navigate to order details after a short delay
    setTimeout(() => {
      navigate(`/orders/${orderId}`)
    }, 500)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Order Execution Dashboard</h1>
        <p className="mt-2 text-sm text-gray-600">
          Create and monitor your cryptocurrency orders in real-time
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <OrderForm onOrderCreated={handleOrderCreated} />
        </div>
        
        {activeOrderId && (
          <div>
            <OrderStatus orderId={activeOrderId} />
          </div>
        )}
      </div>

      {/* Active Orders List - Shows all orders that are not completed */}
      <div>
        <ActiveOrders />
      </div>
    </div>
  )
}

