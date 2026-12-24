import { createBrowserRouter, Navigate } from 'react-router'
import LoginPage from '../pages/auth/LoginPage'
import SignupPage from '../pages/auth/SignupPage'
import RequireAuth from '../components/auth/RequireAuth'
import OwnerLayout from '../components/layout/OwnerLayout'
import OrderBoardPage from '../pages/order/OrderBoardPage'
import MenuListPage from '../pages/menu/MenuListPage'
import MenuFormPage from '../pages/menu/MenuFormPage'
import ReviewListPage from '../pages/review/ReviewListPage'
import ReviewReplyPage from '../pages/review/ReviewReplyPage'
import TodaySummaryPage from '../pages/sales/TodaySummaryPage'
import OrderHistoryPage from '../pages/sales/OrderHistoryPage'
import SalesReportPage from '../pages/sales/SalesReportPage'
import InventoryPage from '../pages/inventory/InventoryPage'
import StocktakePage from '../pages/inventory/StocktakePage'
import LedgerPage from '../pages/inventory/LedgerPage'
import PurchaseSuggestionPage from '../pages/inventory/PurchaseSuggestionPage'
import PurchaseOrdersPage from '../pages/inventory/PurchaseOrdersPage'
import InboundsPage from '../pages/inventory/InboundsPage'
import SuppliersPage from '../pages/inventory/SuppliersPage'
import RecipesPage from '../pages/inventory/RecipesPage'
import StoreInfoPage from '../pages/store/StoreInfoPage'
import StoreApplyPage from '../pages/store/StoreApplyPage'
import BusinessHoursPage from '../pages/store/BusinessHoursPage'
import RequireAdmin from '../components/auth/RequireAdmin'
import AdminLayout from '../components/admin/AdminLayout'
import AdminDashboardPage from '../pages/admin/AdminDashboardPage'
import AdminControlPage from '../pages/admin/AdminControlPage'
import AdminCookingPage from '../pages/admin/AdminCookingPage'
import AdminActivityLogPage from '../pages/admin/AdminActivityLogPage'
import AdminChurnPage from '../pages/admin/AdminChurnPage'
import AdminMonitoringPage from '../pages/admin/AdminMonitoringPage'

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/login" replace /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/signup', element: <SignupPage /> },
  {
    // 로그인해야 들어갈 수 있는 화면 (로그인 안 했으면 /login 으로)
    element: <RequireAuth />,
    children: [
      {
        // 로그인 후 화면은 모두 상단 바 + 내비 바 안에 그린다
        element: <OwnerLayout />,
        children: [
          { path: '/orders', element: <OrderBoardPage /> },
          { path: '/menus', element: <MenuListPage /> },
          { path: '/menus/new', element: <MenuFormPage /> },
          { path: '/menus/:menuId', element: <MenuFormPage /> },
          { path: '/reviews', element: <ReviewListPage /> },
          { path: '/reviews/:reviewId', element: <ReviewReplyPage /> },
          { path: '/sales', element: <TodaySummaryPage /> },
          { path: '/sales/orders', element: <OrderHistoryPage /> },
          { path: '/sales/report', element: <SalesReportPage /> },
          { path: '/inventory', element: <InventoryPage /> },
          { path: '/inventory/stocktake', element: <StocktakePage /> },
          { path: '/inventory/ledger', element: <LedgerPage /> },
          { path: '/inventory/purchase', element: <PurchaseSuggestionPage /> },
          { path: '/inventory/orders', element: <PurchaseOrdersPage /> },
          { path: '/inventory/inbounds', element: <InboundsPage /> },
          { path: '/inventory/suppliers', element: <SuppliersPage /> },
          { path: '/inventory/recipes', element: <RecipesPage /> },
          { path: '/store', element: <StoreInfoPage /> },
          { path: '/store/apply', element: <StoreApplyPage /> },
          { path: '/store/hours', element: <BusinessHoursPage /> },
        ],
      },
      {
        // 관리자 화면 (DUDU-53). 관리자가 아니면 /orders 로, 업주 화면과 다른 틀(AdminLayout)
        element: <RequireAdmin />,
        children: [
          {
            element: <AdminLayout />,
            children: [
              { path: '/admin', element: <AdminDashboardPage /> },
              { path: '/admin/control', element: <AdminControlPage /> },
              { path: '/admin/cooking', element: <AdminCookingPage /> },
              { path: '/admin/logs', element: <AdminActivityLogPage /> },
              { path: '/admin/churn', element: <AdminChurnPage /> },
              { path: '/admin/monitoring', element: <AdminMonitoringPage /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])
