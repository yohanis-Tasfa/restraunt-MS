import { useState } from "react";
import { Link } from "react-router-dom";
import Sidebar from "./Sidebar";
import {
  Menu,
  Building2,
  ExternalLink,
  PanelLeftClose,
  PanelLeft,
  Database,
  Sparkles,
} from "lucide-react";
import { useTipNotifications } from "../../hooks/useTipNotifications";
import { useGlobalNotifications } from "../../hooks/useGlobalNotifications";
import NotificationBellDropdown from "../notifications/NotificationBellDropdown";
import { ThemeToggle } from "../ui/ThemeToggle";
import { useDemoModeStore } from "../../store/demoModeStore";
import { useAuthStore } from "../../store/authStore";
import CashierKOTStationDialog from "../kitchen/CashierKOTStationDialog";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { isDemoMode, toggleDemoMode, setDemoMode } = useDemoModeStore();
  const { user } = useAuthStore();

  // Enable tip notifications globally for all logged-in users
  useTipNotifications();

  // Enable global real-time notifications (Order Ready & Waiter Calls with chimes + voice speech)
  useGlobalNotifications();

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-[#0b0a08] text-gray-900 dark:text-gray-100">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        isCollapsed={sidebarCollapsed}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Bar */}
        <header className="bg-white dark:bg-[#14110d] border-b border-gray-200 dark:border-[#332a1b] h-14 shrink-0">
          <div className="flex items-center justify-between h-full px-4 gap-4">
            {/* Left Section: Toggle & Branch */}
            <div className="flex items-center gap-3">
              {/* Desktop/Tablet Sidebar Collapse Toggle */}
              <button
                type="button"
                onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                className="hidden lg:flex p-2 hover:bg-gray-100 dark:hover:bg-[#1c1812] rounded-lg transition-colors text-gray-600 dark:text-gray-300"
                title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {sidebarCollapsed ? (
                  <PanelLeft className="w-5 h-5" />
                ) : (
                  <PanelLeftClose className="w-5 h-5" />
                )}
              </button>

              {/* Mobile Menu Toggle */}
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 hover:bg-gray-100 dark:hover:bg-[#1c1812] rounded-lg transition-colors text-gray-600 dark:text-gray-300"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Active Branch Badge */}
              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 border border-gray-200 dark:border-[#332a1b] bg-gray-50/80 dark:bg-[#1c1812] rounded-lg text-gray-900 dark:text-gray-100">
                <Building2 className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308]" />
                <span className="text-sm font-semibold">
                  {user?.branch?.name || "Main Branch"}
                </span>
              </div>
            </div>

            {/* Right Section: Actions & Icons */}
            <div className="flex items-center gap-2">
              {/* Live DB vs Demo Mode Switcher */}
              <button
                type="button"
                onClick={toggleDemoMode}
                title={
                  isDemoMode
                    ? "Demo Data Mode active — click to switch back to Live Database"
                    : "Live Database Mode active — click to preview Demo Data"
                }
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  isDemoMode
                    ? "bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-700/60 hover:bg-amber-100 dark:hover:bg-amber-950/80"
                    : "bg-stone-100 dark:bg-[#1c1812] text-amber-800 dark:text-[#eab308] border-amber-200 dark:border-[#332a1b] hover:bg-amber-50 dark:hover:bg-[#262016]"
                }`}
              >
                {isDemoMode ? (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Demo Data</span>
                  </>
                ) : (
                  <>
                    <Database className="w-3.5 h-3.5" />
                    <span>Live DB</span>
                  </>
                )}
              </button>

              <Link
                to="/"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-[#1c1812] border border-gray-200 dark:border-[#332a1b] rounded-lg"
                title="View Public Menu & Website"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Public Site</span>
              </Link>

              <ThemeToggle size="sm" />

              {/* Interactive Notification Bell Dropdown */}
              <NotificationBellDropdown />
            </div>
          </div>
        </header>

        {/* Demo Mode Indicator Banner */}
        {isDemoMode && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/60 px-4 py-1.5 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                <strong>Demo Data Preview Active:</strong> Sample restaurant
                metrics and records are shown for UI review.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setDemoMode(false)}
              className="px-2.5 py-0.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-semibold text-[11px] shrink-0 cursor-pointer transition-colors"
            >
              Switch to Live DB
            </button>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto bg-gray-50 dark:bg-[#0b0a08] text-gray-900 dark:text-gray-100">
          {children}
        </main>

        {/* Compact Staff Portal Footer */}
        <footer className="shrink-0 bg-white dark:bg-[#14110d] border-t border-gray-200 dark:border-[#332a1b] px-4 py-1.5 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
          <div className="flex items-center gap-2 truncate">
            <span className="font-semibold text-gray-700 dark:text-gray-300">
              Yoni Restaurant POS
            </span>
            <span className="hidden sm:inline">•</span>
            <span className="hidden sm:inline">
              {user?.branch?.name || "Main Branch"}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to="/track"
              className="hover:text-amber-700 dark:hover:text-[#eab308]"
            >
              Track Portal
            </Link>
            <span>© {new Date().getFullYear()} Yoni RMS</span>
          </div>
        </footer>
      </div>

      {/* Cashier Desktop KOT Print Station Modal */}
      <CashierKOTStationDialog />
    </div>
  );
}
