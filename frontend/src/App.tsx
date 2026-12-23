import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import LoginPage from './pages/LoginPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import DashboardPage from './pages/DashboardPage';
import CashierDashboardPage from './pages/CashierDashboardPage';
import WaiterDashboardPage from './pages/WaiterDashboardPage';
import POSPage from './pages/POSPage';
import KitchenPage from './pages/KitchenPage';
import OrdersPage from './pages/OrdersPage';
import TablesPage from './pages/TablesPage';
import ReservationsPage from './pages/ReservationsPage';
import MenuManagementPage from './pages/MenuManagementPage';
import RecipesPage from './pages/RecipesPage';
import InventoryPage from './pages/InventoryPage';
import ExpensesPage from './pages/ExpensesPage';
import ReportsPage from './pages/ReportsPage';
import EmployeesPage from './pages/EmployeesPage';
import UsersPage from './pages/UsersPage';
import PayrollPage from './pages/PayrollPage';
import ProfilePage from './pages/ProfilePage';
import CustomerMenuPage from './pages/CustomerMenuPage';
import WaiterCallsPage from './pages/WaiterCallsPage';
import BillRequestQueuePage from './pages/BillRequestQueuePage';
import WaiterTipsPage from './pages/WaiterTipsPage';
import TipsManagementPage from './pages/TipsManagementPage';
import PublicLandingPage from './pages/PublicLandingPage';
import PublicTrackOrderPage from './pages/PublicTrackOrderPage';
import IngredientsPage from './pages/IngredientsPage';
import PurchaseOrdersPage from './pages/PurchaseOrdersPage';
import SuppliersPage from './pages/SuppliersPage';
import CustomersPage from './pages/CustomersPage';
import SettingsPage from './pages/SettingsPage';
import DashboardLayout from './components/layout/DashboardLayout';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuthStore } from './store/authStore';
import { WebSocketProvider } from './contexts/WebSocketContext';
import { ThemeProvider } from './contexts/ThemeContext';
import ErrorBoundary from './components/common/ErrorBoundary';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

// Layout wrapper component
function LayoutWrapper() {
  return (
    <DashboardLayout>
      <Outlet />
    </DashboardLayout>
  );
}

// Role-based dashboard component
function RoleBasedDashboard() {
  const user = useAuthStore((state) => state.user);
  const userRole = user?.role?.name;

  // Cashiers get simplified dashboard
  if (userRole === 'Cashier') {
    return <CashierDashboardPage />;
  }

  // Waiters get their own dashboard
  if (userRole === 'Waiter') {
    return <WaiterDashboardPage />;
  }

  // Kitchen Staff should redirect to their main work page
  if (userRole === 'Kitchen Staff') {
    return <Navigate to="/admin/kitchen" replace />;
  }

  // Owner and Manager get full dashboard
  return <DashboardPage />;
}

function App() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <WebSocketProvider>
          <BrowserRouter>
            <ErrorBoundary>
              <Routes>
              {/* Public routes - NO authentication required */}
              <Route path="/" element={<PublicLandingPage />} />
              <Route path="/menu/table/:qrCode" element={<CustomerMenuPage />} />
              <Route path="/track" element={<PublicTrackOrderPage />} />
              <Route path="/track/:trackingCode" element={<PublicTrackOrderPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/admin/reset-password" element={<ResetPasswordPage />} />

              {/* Admin login route */}
              <Route
                path="/admin/login"
                element={isAuthenticated ? <Navigate to="/admin/dashboard" replace /> : <LoginPage />}
              />

              {/* Protected admin routes with persistent layout */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <LayoutWrapper />
                  </ProtectedRoute>
                }
              >
                <Route path="dashboard" element={<RoleBasedDashboard />} />
                <Route
                  path="pos"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Cashier', 'Waiter']}>
                      <POSPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="kitchen"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Kitchen Staff']}>
                      <KitchenPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="orders"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Cashier', 'Waiter']}>
                      <OrdersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="bill-requests"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Cashier']}>
                      <BillRequestQueuePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="my-tips"
                  element={
                    <ProtectedRoute allowedRoles={['Waiter']}>
                      <WaiterTipsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="tips-management"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager']}>
                      <TipsManagementPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="tables"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Waiter']}>
                      <TablesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="waiter-calls"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Waiter']}>
                      <WaiterCallsPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="reservations" element={<ReservationsPage />} />
                <Route
                  path="menu"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager']}>
                      <MenuManagementPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="ingredients"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Kitchen Staff']}>
                      <IngredientsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="ingredient-requests"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Kitchen Staff']}>
                      <IngredientsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="recipes"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Kitchen Staff']}>
                      <RecipesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="inventory"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager']}>
                      <InventoryPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="purchases"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager']}>
                      <PurchaseOrdersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="purchase-orders"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager']}>
                      <PurchaseOrdersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="suppliers"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Super Admin', 'Admin']}>
                      <SuppliersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="customers"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Super Admin', 'Admin']}>
                      <CustomersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="settings"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Super Admin', 'Admin']}>
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="expenses"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager']}>
                      <ExpensesPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="reports"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager']}>
                      <ReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="users"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager']}>
                      <UsersPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="payroll"
                  element={
                    <ProtectedRoute allowedRoles={['Owner', 'Manager', 'Super Admin', 'Admin']}>
                      <PayrollPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="employees"
                  element={<Navigate to="/admin/users" replace />}
                />
                <Route
                  path="profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
              </Route>
              <Route
                path="purchases"
                element={
                  <ProtectedRoute allowedRoles={['Owner', 'Manager']}>
                    <PurchaseOrdersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="purchase-orders"
                element={
                  <ProtectedRoute allowedRoles={['Owner', 'Manager']}>
                    <PurchaseOrdersPage />
                  </ProtectedRoute>
                }
              />

              {/* Redirect old admin routes to new /admin/* structure */}
              <Route path="/login" element={<Navigate to="/admin/login" replace />} />
              <Route path="/orders" element={<Navigate to="/admin/orders" replace />} />
              <Route path="/pos" element={<Navigate to="/admin/pos" replace />} />
              <Route path="/tables" element={<Navigate to="/admin/tables" replace />} />

              {/* Catch all - redirect to home */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </ErrorBoundary>
          </BrowserRouter>
          <Toaster position="top-right" />
        </WebSocketProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
