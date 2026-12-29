import { lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import PublicLandingPage from "./pages/PublicLandingPage";
import DashboardLayout from "./components/layout/DashboardLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import { useAuthStore } from "./store/authStore";
import { WebSocketProvider } from "./contexts/WebSocketContext";
import { ThemeProvider, useTheme } from "./contexts/ThemeContext";
import ErrorBoundary from "./components/common/ErrorBoundary";

const LoginPage = lazy(() => import("./pages/LoginPage"));
const CustomerMenuPage = lazy(() => import("./pages/CustomerMenuPage"));
const PublicTrackOrderPage = lazy(() => import("./pages/PublicTrackOrderPage"));

const ResetPasswordPage = lazy(() => import("./pages/ResetPasswordPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const CashierDashboardPage = lazy(() => import("./pages/CashierDashboardPage"));
const WaiterDashboardPage = lazy(() => import("./pages/WaiterDashboardPage"));
const POSPage = lazy(() => import("./pages/POSPage"));
const KitchenPage = lazy(() => import("./pages/KitchenPage"));
const OrdersPage = lazy(() => import("./pages/OrdersPage"));
const TablesPage = lazy(() => import("./pages/TablesPage"));
const ReservationsPage = lazy(() => import("./pages/ReservationsPage"));
const MenuManagementPage = lazy(() => import("./pages/MenuManagementPage"));
const RecipesPage = lazy(() => import("./pages/RecipesPage"));
const InventoryPage = lazy(() => import("./pages/InventoryPage"));
const ExpensesPage = lazy(() => import("./pages/ExpensesPage"));
const ReportsPage = lazy(() => import("./pages/ReportsPage"));
const UsersPage = lazy(() => import("./pages/UsersPage"));
const PayrollPage = lazy(() => import("./pages/PayrollPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const WaiterCallsPage = lazy(() => import("./pages/WaiterCallsPage"));
const BillRequestQueuePage = lazy(() => import("./pages/BillRequestQueuePage"));
const WaiterTipsPage = lazy(() => import("./pages/WaiterTipsPage"));
const TipsManagementPage = lazy(() => import("./pages/TipsManagementPage"));
const IngredientsPage = lazy(() => import("./pages/IngredientsPage"));
const PurchaseOrdersPage = lazy(() => import("./pages/PurchaseOrdersPage"));
const SuppliersPage = lazy(() => import("./pages/SuppliersPage"));
const CustomersPage = lazy(() => import("./pages/CustomersPage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const MyDeliveriesPage = lazy(() => import("./pages/MyDeliveriesPage"));

function PageLoader() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-gray-500 dark:text-gray-400">
        <div className="w-8 h-8 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
        <span className="text-xs font-medium tracking-wide uppercase">
          Loading module...
        </span>
      </div>
    </div>
  );
}

function ThemedToaster() {
  const { theme } = useTheme();
  const isDark = theme === "dark";

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        style: isDark
          ? {
              background: "#0d111a",
              color: "#f8fafc",
              border: "1px solid #283044",
            }
          : {
              background: "#ffffff",
              color: "#17140f",
              border: "1px solid #e5e7eb",
            },
      }}
    />
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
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
  if (userRole === "Cashier") {
    return <CashierDashboardPage />;
  }

  // Waiters get their own dashboard
  if (userRole === "Waiter") {
    return <WaiterDashboardPage />;
  }

  // Kitchen Staff should redirect to their main work page
  if (userRole === "Kitchen Staff") {
    return <Navigate to="/admin/kitchen" replace />;
  }

  // Delivery Drivers should redirect to their mobile delivery queue
  if (userRole === "Driver") {
    return <Navigate to="/admin/deliveries" replace />;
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
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  {/* Public routes - NO authentication required */}
                  <Route path="/" element={<PublicLandingPage />} />
                  <Route
                    path="/menu/table/:qrCode"
                    element={<CustomerMenuPage />}
                  />
                  <Route path="/track" element={<PublicTrackOrderPage />} />
                  <Route
                    path="/track/:trackingCode"
                    element={<PublicTrackOrderPage />}
                  />
                  <Route
                    path="/reset-password"
                    element={<ResetPasswordPage />}
                  />
                  <Route
                    path="/admin/reset-password"
                    element={<ResetPasswordPage />}
                  />

                  {/* Admin login route */}
                  <Route
                    path="/admin/login"
                    element={
                      isAuthenticated ? (
                        <Navigate to="/admin/dashboard" replace />
                      ) : (
                        <LoginPage />
                      )
                    }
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
                        <ProtectedRoute
                          allowedRoles={[
                            "Owner",
                            "Manager",
                            "Cashier",
                            "Waiter",
                          ]}
                        >
                          <POSPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="kitchen"
                      element={
                        <ProtectedRoute
                          allowedRoles={["Owner", "Manager", "Kitchen Staff"]}
                        >
                          <KitchenPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="deliveries"
                      element={
                        <ProtectedRoute
                          allowedRoles={[
                            "Owner",
                            "Manager",
                            "Driver",
                            "Cashier",
                          ]}
                        >
                          <MyDeliveriesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="orders"
                      element={
                        <ProtectedRoute
                          allowedRoles={[
                            "Owner",
                            "Manager",
                            "Cashier",
                            "Waiter",
                          ]}
                        >
                          <OrdersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="bill-requests"
                      element={
                        <ProtectedRoute
                          allowedRoles={["Owner", "Manager", "Cashier"]}
                        >
                          <BillRequestQueuePage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="my-tips"
                      element={
                        <ProtectedRoute allowedRoles={["Waiter"]}>
                          <WaiterTipsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="tips-management"
                      element={
                        <ProtectedRoute allowedRoles={["Owner", "Manager"]}>
                          <TipsManagementPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="tables"
                      element={
                        <ProtectedRoute
                          allowedRoles={["Owner", "Manager", "Waiter"]}
                        >
                          <TablesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="waiter-calls"
                      element={
                        <ProtectedRoute
                          allowedRoles={["Owner", "Manager", "Waiter"]}
                        >
                          <WaiterCallsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route path="reservations" element={<ReservationsPage />} />
                    <Route
                      path="menu"
                      element={
                        <ProtectedRoute allowedRoles={["Owner", "Manager"]}>
                          <MenuManagementPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="ingredients"
                      element={
                        <ProtectedRoute
                          allowedRoles={["Owner", "Manager", "Kitchen Staff"]}
                        >
                          <IngredientsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="ingredient-requests"
                      element={
                        <ProtectedRoute
                          allowedRoles={["Owner", "Manager", "Kitchen Staff"]}
                        >
                          <IngredientsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="recipes"
                      element={
                        <ProtectedRoute
                          allowedRoles={["Owner", "Manager", "Kitchen Staff"]}
                        >
                          <RecipesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="inventory"
                      element={
                        <ProtectedRoute allowedRoles={["Owner", "Manager"]}>
                          <InventoryPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="purchases"
                      element={
                        <ProtectedRoute allowedRoles={["Owner", "Manager"]}>
                          <PurchaseOrdersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="purchase-orders"
                      element={
                        <ProtectedRoute allowedRoles={["Owner", "Manager"]}>
                          <PurchaseOrdersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="suppliers"
                      element={
                        <ProtectedRoute
                          allowedRoles={[
                            "Owner",
                            "Manager",
                            "Super Admin",
                            "Admin",
                          ]}
                        >
                          <SuppliersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="customers"
                      element={
                        <ProtectedRoute
                          allowedRoles={[
                            "Owner",
                            "Manager",
                            "Super Admin",
                            "Admin",
                          ]}
                        >
                          <CustomersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="settings"
                      element={
                        <ProtectedRoute
                          allowedRoles={[
                            "Owner",
                            "Manager",
                            "Super Admin",
                            "Admin",
                          ]}
                        >
                          <SettingsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="expenses"
                      element={
                        <ProtectedRoute allowedRoles={["Owner", "Manager"]}>
                          <ExpensesPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="reports"
                      element={
                        <ProtectedRoute allowedRoles={["Owner", "Manager"]}>
                          <ReportsPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="users"
                      element={
                        <ProtectedRoute allowedRoles={["Owner", "Manager"]}>
                          <UsersPage />
                        </ProtectedRoute>
                      }
                    />
                    <Route
                      path="payroll"
                      element={
                        <ProtectedRoute
                          allowedRoles={[
                            "Owner",
                            "Manager",
                            "Super Admin",
                            "Admin",
                          ]}
                        >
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
                      <ProtectedRoute allowedRoles={["Owner", "Manager"]}>
                        <PurchaseOrdersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="purchase-orders"
                    element={
                      <ProtectedRoute allowedRoles={["Owner", "Manager"]}>
                        <PurchaseOrdersPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Redirect old admin routes to new /admin/* structure */}
                  <Route
                    path="/login"
                    element={<Navigate to="/admin/login" replace />}
                  />
                  <Route
                    path="/orders"
                    element={<Navigate to="/admin/orders" replace />}
                  />
                  <Route
                    path="/pos"
                    element={<Navigate to="/admin/pos" replace />}
                  />
                  <Route
                    path="/tables"
                    element={<Navigate to="/admin/tables" replace />}
                  />

                  {/* Catch all - redirect to home */}
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </BrowserRouter>
          <ThemedToaster />
        </WebSocketProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
