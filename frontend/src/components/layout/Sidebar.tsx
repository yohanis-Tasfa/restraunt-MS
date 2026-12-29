import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "../../store/authStore";
import { waiterCallsApi } from "../../api/waiter-calls";
import { useWebSocket } from "../../contexts/WebSocketContext";
import { billRequestsApi } from "../../api/billRequests";
import { ingredientRequestsApi } from "../../api/ingredientRequests";
import logo from "../../assets/image.png";
import {
  LayoutDashboard,
  ShoppingCart,
  ChefHat,
  ListOrdered,
  Users,
  UtensilsCrossed,
  Beef,
  Package,
  ClipboardList,
  LogOut,
  Store,
  X,
  Wallet,
  BarChart3,
  Bell,
  Wifi,
  WifiOff,
  FileText,
  DollarSign,
  PackagePlus,
  Truck,
  Banknote,
  Building2,
  UserCheck,
  Settings,
} from "lucide-react";
import { cn } from "../../lib/utils";

interface NavItem {
  label: string;
  icon: any;
  path: string;
  badge?: number;
  roles?: string[]; // If undefined, accessible to all
}

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isCollapsed?: boolean;
}

export default function Sidebar({
  isOpen,
  onClose,
  isCollapsed = false,
}: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { user, logout } = useAuthStore();
  const { isConnected, socket } = useWebSocket();

  // Check if current user role can view waiter calls & bill requests
  const canSeeWaiterCalls = [
    "Owner",
    "Manager",
    "Waiter",
    "Super Admin",
    "Admin",
  ].includes(user?.role?.name || "");
  const canSeeBillRequests = [
    "Owner",
    "Manager",
    "Cashier",
    "Super Admin",
    "Admin",
  ].includes(user?.role?.name || "");
  const canSeeIngredientRequests = [
    "Owner",
    "Manager",
    "Super Admin",
    "Admin",
    "Kitchen Staff",
  ].includes(user?.role?.name || "");

  // Query active waiter calls count for real-time red notification badge with fast fallback polling
  const { data: activeCalls = [] } = useQuery({
    queryKey: ["waiter-calls-active"],
    queryFn: async () => {
      try {
        const calls = await waiterCallsApi.getActiveCalls();
        return Array.isArray(calls) ? calls : [];
      } catch (err) {
        console.error("Error fetching active waiter calls count:", err);
        return [];
      }
    },
    enabled: !!user && canSeeWaiterCalls,
    refetchInterval: 4000,
  });

  const pendingCallsCount = Array.isArray(activeCalls)
    ? activeCalls.filter(
        (call) => call.status === "PENDING" || call.status === "pending",
      ).length
    : 0;

  // Listen for real-time WebSocket events to update waiter calls count immediately
  useEffect(() => {
    if (!socket || !canSeeWaiterCalls) return;

    const handleWaiterCallUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ["waiter-calls-active"] });
      queryClient.invalidateQueries({ queryKey: ["waiter-calls"] });
    };

    socket.on("waiter-call:created", handleWaiterCallUpdate);
    socket.on("waiter-call:acknowledged", handleWaiterCallUpdate);
    socket.on("waiter-call:completed", handleWaiterCallUpdate);
    socket.on("waiter-call:cancelled", handleWaiterCallUpdate);
    socket.on("waiter-call:updated", handleWaiterCallUpdate);
    socket.on("waiter:called", handleWaiterCallUpdate);

    return () => {
      socket.off("waiter-call:created", handleWaiterCallUpdate);
      socket.off("waiter-call:acknowledged", handleWaiterCallUpdate);
      socket.off("waiter-call:completed", handleWaiterCallUpdate);
      socket.off("waiter-call:cancelled", handleWaiterCallUpdate);
      socket.off("waiter-call:updated", handleWaiterCallUpdate);
      socket.off("waiter:called", handleWaiterCallUpdate);
    };
  }, [socket, canSeeWaiterCalls, queryClient]);

  // Query pending bill requests count for Cashier / Manager
  const { data: pendingBillRequestsCount = 0 } = useQuery({
    queryKey: ["bill-requests", "pending-count"],
    queryFn: async () => {
      try {
        const count = await billRequestsApi.getPendingCount();
        return typeof count === "number" ? count : 0;
      } catch (err) {
        console.error("Error fetching pending bill requests count:", err);
        return 0;
      }
    },
    enabled: !!user && canSeeBillRequests,
    refetchInterval: 5000,
  });

  // Listen for real-time WebSocket events to update bill request count immediately
  useEffect(() => {
    if (!socket || !canSeeBillRequests) return;

    const handleBillRequestUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ["bill-requests"] });
    };

    socket.on("billRequest:created", handleBillRequestUpdate);
    socket.on("billRequest:processed", handleBillRequestUpdate);
    socket.on("billRequest:completed", handleBillRequestUpdate);
    socket.on("billRequest:cancelled", handleBillRequestUpdate);

    return () => {
      socket.off("billRequest:created", handleBillRequestUpdate);
      socket.off("billRequest:processed", handleBillRequestUpdate);
      socket.off("billRequest:completed", handleBillRequestUpdate);
      socket.off("billRequest:cancelled", handleBillRequestUpdate);
    };
  }, [socket, canSeeBillRequests, queryClient]);

  // Query pending ingredient requests count for Manager / Owner / Kitchen Staff
  const { data: pendingIngredientRequestsCount = 0 } = useQuery({
    queryKey: ["ingredient-requests", "pending-count", user?.branch?.id],
    queryFn: async () => {
      try {
        const requests = await ingredientRequestsApi.getAll({
          branchId: user?.branch?.id,
          status: "PENDING",
        });
        return Array.isArray(requests) ? requests.length : 0;
      } catch (err) {
        return 0;
      }
    },
    enabled: !!user && canSeeIngredientRequests,
    refetchInterval: 6000,
  });

  // Listen for real-time WebSocket events to update ingredient requests count
  useEffect(() => {
    if (!socket || !canSeeIngredientRequests) return;

    const handleIngredientRequestUpdate = () => {
      queryClient.invalidateQueries({ queryKey: ["ingredient-requests"] });
    };

    socket.on("ingredientRequest:created", handleIngredientRequestUpdate);
    socket.on("ingredientRequest:updated", handleIngredientRequestUpdate);
    socket.on("ingredientRequest:approved", handleIngredientRequestUpdate);
    socket.on("ingredientRequest:rejected", handleIngredientRequestUpdate);
    socket.on("ingredientRequest:cancelled", handleIngredientRequestUpdate);

    return () => {
      socket.off("ingredientRequest:created", handleIngredientRequestUpdate);
      socket.off("ingredientRequest:updated", handleIngredientRequestUpdate);
      socket.off("ingredientRequest:approved", handleIngredientRequestUpdate);
      socket.off("ingredientRequest:rejected", handleIngredientRequestUpdate);
      socket.off("ingredientRequest:cancelled", handleIngredientRequestUpdate);
    };
  }, [socket, canSeeIngredientRequests, queryClient]);

  // Overview Section Items
  const overviewItems: NavItem[] = [
    {
      label: "Dashboard",
      icon: LayoutDashboard,
      path: "/admin/dashboard",
      roles: ["Owner", "Manager", "Cashier", "Waiter", "Super Admin", "Admin"],
    },
    {
      label: "POS",
      icon: ShoppingCart,
      path: "/admin/pos",
      roles: ["Owner", "Manager", "Waiter"],
    },
    {
      label: "Orders",
      icon: ListOrdered,
      path: "/admin/orders",
      roles: ["Owner", "Manager", "Cashier", "Waiter", "Super Admin", "Admin"],
    },
    {
      label: "Kitchen",
      icon: ChefHat,
      path: "/admin/kitchen",
      roles: ["Owner", "Manager", "Kitchen Staff"],
    },
  ];

  // Operations Section Items
  const operationsItems: NavItem[] = [
    {
      label: "Tables",
      icon: Store,
      path: "/admin/tables",
      roles: ["Owner", "Manager", "Waiter"],
    },
    {
      label: "Waiter Calls",
      icon: Bell,
      path: "/admin/waiter-calls",
      badge: pendingCallsCount > 0 ? pendingCallsCount : undefined,
      roles: ["Owner", "Manager", "Waiter", "Super Admin", "Admin"],
    },
    {
      label: "Bill Requests",
      icon: FileText,
      path: "/admin/bill-requests",
      badge:
        pendingBillRequestsCount > 0 ? pendingBillRequestsCount : undefined,
      roles: ["Owner", "Manager", "Cashier"],
    },
    {
      label: "My Tips",
      icon: DollarSign,
      path: "/admin/my-tips",
      roles: ["Waiter"],
    },
    {
      label: "My Deliveries",
      icon: Truck,
      path: "/admin/deliveries",
      roles: ["Owner", "Manager", "Driver"],
    },
    {
      label: "Reservations",
      icon: ClipboardList,
      path: "/admin/reservations",
      roles: ["Owner", "Manager", "Cashier", "Waiter"],
    },
    {
      label: "Menu",
      icon: UtensilsCrossed,
      path: "/admin/menu",
      roles: ["Owner", "Manager"],
    },
    {
      label: "Recipes",
      icon: Beef,
      path: "/admin/recipes",
      roles: ["Owner", "Manager", "Kitchen Staff"],
    },
    {
      label: "Ingredient Requests",
      icon: PackagePlus,
      path: "/admin/ingredient-requests",
      badge:
        pendingIngredientRequestsCount > 0
          ? pendingIngredientRequestsCount
          : undefined,
      roles: ["Owner", "Manager", "Kitchen Staff"],
    },
    {
      label: "Inventory",
      icon: Package,
      path: "/admin/inventory",
      roles: ["Owner", "Manager"],
    },
    {
      label: "Purchase Orders",
      icon: Truck,
      path: "/admin/purchases",
      roles: ["Owner", "Manager"],
    },
    {
      label: "Suppliers",
      icon: Building2,
      path: "/admin/suppliers",
      roles: ["Owner", "Manager", "Super Admin", "Admin"],
    },
  ];

  // Business Section Items
  const businessItems: NavItem[] = [
    {
      label: "Customers",
      icon: UserCheck,
      path: "/admin/customers",
      roles: ["Owner", "Manager", "Super Admin", "Admin"],
    },
    {
      label: "Users & Staff",
      icon: Users,
      path: "/admin/users",
      roles: ["Owner", "Manager", "Super Admin", "Admin"],
    },
    {
      label: "Payroll",
      icon: Banknote,
      path: "/admin/payroll",
      roles: ["Owner", "Manager", "Super Admin", "Admin"],
    },
    {
      label: "Expenses",
      icon: Wallet,
      path: "/admin/expenses",
      roles: ["Owner", "Manager"],
    },
    {
      label: "Tips Management",
      icon: DollarSign,
      path: "/admin/tips-management",
      roles: ["Owner", "Manager"],
    },
    {
      label: "Reports",
      icon: BarChart3,
      path: "/admin/reports",
      roles: ["Owner", "Manager"],
    },
    {
      label: "Settings",
      icon: Settings,
      path: "/admin/settings",
      roles: ["Owner", "Manager", "Super Admin", "Admin"],
    },
  ];

  const isActive = (path: string) => location.pathname === path;

  // Filter navigation items based on user role
  const canAccessItem = (item: NavItem) => {
    // Owner, Super Admin, and Admin have access to everything
    if (["Owner", "Super Admin", "Admin"].includes(user?.role?.name || ""))
      return true;
    // If no roles specified, everyone can access
    if (!item.roles) return true;
    // Check if user's role is in the allowed roles
    return item.roles.includes(user?.role?.name || "");
  };

  const filteredOverviewItems = overviewItems.filter(canAccessItem);
  const filteredOperationsItems = operationsItems.filter(canAccessItem);
  const filteredBusinessItems = businessItems.filter(canAccessItem);

  const handleNavigate = (path: string) => {
    navigate(path);
    onClose(); // Close sidebar on mobile after navigation
  };

  return (
    <>
      {/* Overlay for mobile */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <div
        className={cn(
          "fixed lg:static inset-y-0 left-0 z-50 bg-white dark:bg-[#0d111a] border-r border-gray-200 dark:border-[#283044] flex flex-col h-screen transition-[width,transform] duration-300 ease-in-out",
          // Mobile: slide in/out
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
          // Desktop/Tablet: collapse to icon-only
          isCollapsed ? "lg:w-16" : "w-56",
        )}
      >
        {/* Logo - Horizontal layout with text on right */}
        <div
          className={cn(
            "p-3 border-b border-gray-200 dark:border-[#283044] flex items-center",
            isCollapsed ? "lg:justify-center" : "justify-between",
          )}
        >
          <div
            className={cn("flex items-center gap-3", isCollapsed && "lg:gap-0")}
          >
            <img
              src={logo}
              alt="Yoni Restaurant Logo"
              className={cn(
                "rounded-lg object-cover flex-shrink-0",
                isCollapsed ? "w-10 h-10" : "w-12 h-12",
              )}
            />
            {!isCollapsed && (
              <div>
                <h1 className="font-bold text-gray-900 dark:text-white text-sm">
                  Yoni Restaurant
                </h1>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {user?.branch?.name || "Main Branch"}
                </p>
              </div>
            )}
          </div>
          {/* Close button for mobile */}
          {!isCollapsed && (
            <button
              onClick={onClose}
              className="lg:hidden p-1 hover:bg-gray-100 dark:hover:bg-[#202430] rounded-lg transition-colors"
            >
              <X className="w-4 h-4 text-gray-600 dark:text-[#a3a5b1]" />
            </button>
          )}
        </div>

        {/* WebSocket Status Indicator */}
        {!isCollapsed && (
          <div
            className={cn(
              "mx-3 my-2 px-3 py-2 rounded-lg flex items-center gap-2 text-xs",
              isConnected
                ? "bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-400 border border-transparent dark:border-green-800/40"
                : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 border border-transparent dark:border-red-800/40",
            )}
          >
            {isConnected ? (
              <>
                <Wifi className="w-3.5 h-3.5" />
                <span className="font-medium">Real-time connected</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5" />
                <span className="font-medium">
                  Disconnected - reconnecting...
                </span>
              </>
            )}
          </div>
        )}
        {isCollapsed && (
          <div
            className={cn(
              "mx-2 my-2 p-1.5 rounded-lg flex items-center justify-center",
              isConnected
                ? "bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-400"
                : "bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400",
            )}
            title={
              isConnected
                ? "Real-time connected"
                : "Disconnected - reconnecting..."
            }
          >
            {isConnected ? (
              <Wifi className="w-4 h-4" />
            ) : (
              <WifiOff className="w-4 h-4 animate-pulse" />
            )}
          </div>
        )}

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto py-4">
          <div className="px-2 space-y-1">
            {/* Overview Section */}
            {!isCollapsed && (
              <div className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-[#7c8498] uppercase tracking-wider">
                Overview
              </div>
            )}
            {filteredOverviewItems.map((item) => (
              <button
                key={item.path}
                onClick={() => handleNavigate(item.path)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors relative",
                  isActive(item.path)
                    ? "bg-amber-50 dark:bg-[#28261a] text-amber-800 dark:text-[#f4b62d] font-semibold"
                    : "text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-[#202430] hover:text-gray-900 dark:hover:text-white",
                  isCollapsed && "lg:justify-center lg:px-2",
                )}
                title={isCollapsed ? item.label : undefined}
              >
                {isActive(item.path) && (
                  <span
                    aria-hidden="true"
                    className="hidden dark:block absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#f4b62d]"
                  />
                )}
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-red-600 text-white shadow-sm flex items-center justify-center min-w-[20px] h-5">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </>
                )}
                {isCollapsed && item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute right-1.5 top-1.5 w-2.5 h-2.5 bg-red-600 rounded-full ring-2 ring-white dark:ring-[#0d111a]" />
                )}
              </button>
            ))}

            {/* Operations Section */}
            {!isCollapsed && (
              <div className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-[#7c8498] uppercase tracking-wider mt-4">
                Operations
              </div>
            )}
            {filteredOperationsItems.map((item) => (
              <button
                key={item.path}
                onClick={() => handleNavigate(item.path)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors relative",
                  isActive(item.path)
                    ? "bg-amber-50 dark:bg-[#28261a] text-amber-800 dark:text-[#f4b62d] font-semibold"
                    : "text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-[#202430] hover:text-gray-900 dark:hover:text-white",
                  isCollapsed && "lg:justify-center lg:px-2",
                )}
                title={isCollapsed ? item.label : undefined}
              >
                {isActive(item.path) && (
                  <span
                    aria-hidden="true"
                    className="hidden dark:block absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#f4b62d]"
                  />
                )}
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-red-600 text-white shadow-sm flex items-center justify-center min-w-[20px] h-5">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </>
                )}
                {isCollapsed && item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute right-1.5 top-1.5 w-2.5 h-2.5 bg-red-600 rounded-full ring-2 ring-white dark:ring-[#0d111a]" />
                )}
              </button>
            ))}

            {/* Business Section */}
            {filteredBusinessItems.length > 0 && !isCollapsed && (
              <div className="px-3 py-2 text-xs font-semibold text-gray-500 dark:text-[#7c8498] uppercase tracking-wider mt-4">
                Business
              </div>
            )}
            {filteredBusinessItems.map((item) => (
              <button
                key={item.path}
                onClick={() => handleNavigate(item.path)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors relative",
                  isActive(item.path)
                    ? "bg-amber-50 dark:bg-[#28261a] text-amber-800 dark:text-[#f4b62d] font-semibold"
                    : "text-gray-700 dark:text-slate-200 hover:bg-gray-50 dark:hover:bg-[#202430] hover:text-gray-900 dark:hover:text-white",
                  isCollapsed && "lg:justify-center lg:px-2",
                )}
                title={isCollapsed ? item.label : undefined}
              >
                {isActive(item.path) && (
                  <span
                    aria-hidden="true"
                    className="hidden dark:block absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#f4b62d]"
                  />
                )}
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {!isCollapsed && (
                  <>
                    <span className="flex-1 text-left">{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-red-600 text-white shadow-sm flex items-center justify-center min-w-[20px] h-5">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </>
                )}
                {isCollapsed && item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute right-1.5 top-1.5 w-2.5 h-2.5 bg-red-600 rounded-full ring-2 ring-white dark:ring-[#0d111a]" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* User Section */}
        <div className="p-4 border-t border-gray-200 dark:border-[#283044]">
          <button
            onClick={() => handleNavigate("/admin/profile")}
            className={cn(
              "w-full flex items-center gap-3 mb-3 p-2 rounded-lg hover:bg-gray-50 dark:hover:bg-[#202430] transition-colors relative",
              isActive("/admin/profile") &&
                "bg-amber-50 dark:bg-[#28261a] text-amber-800 dark:text-[#f4b62d]",
              isCollapsed && "lg:justify-center lg:gap-0",
            )}
            title={
              isCollapsed ? `${user?.firstName} ${user?.lastName}` : undefined
            }
          >
            {user?.profilePicture ? (
              <img
                src={user.profilePicture}
                alt={`${user.firstName} ${user.lastName}`}
                className="w-10 h-10 rounded-full object-cover flex-shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-500 to-amber-700 flex items-center justify-center text-white font-semibold flex-shrink-0">
                {user?.firstName?.[0]}
                {user?.lastName?.[0]}
              </div>
            )}
            {!isCollapsed && (
              <div className="flex-1 min-w-0 text-left">
                <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                  {user?.firstName} {user?.lastName}
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                  {user?.role?.name}
                </p>
              </div>
            )}
          </button>
          <button
            onClick={logout}
            className={cn(
              "w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors cursor-pointer",
              isCollapsed && "lg:justify-center lg:px-2",
            )}
            title={isCollapsed ? "Logout" : undefined}
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            {!isCollapsed && "Logout"}
          </button>
        </div>
      </div>
    </>
  );
}
