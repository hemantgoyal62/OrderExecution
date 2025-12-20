import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import OrderHistory from './pages/OrderHistory'
import OrderDetails from './pages/OrderDetails'

// Get base path from Vite config (for GitHub Pages support)
const basename = import.meta.env.BASE_URL || '/'

function App() {
  return (
    <Router basename={basename}>
      <Layout>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/history" element={<OrderHistory />} />
          <Route path="/orders/:orderId" element={<OrderDetails />} />
        </Routes>
      </Layout>
    </Router>
  )
}

export default App

