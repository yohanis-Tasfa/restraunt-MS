import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { cn } from "../../lib/utils";
import { ThemeToggle } from "../ui/ThemeToggle";

interface NavItem {
  label: string;
  href: string;
  section?: string;
}

interface PublicNavbarProps {
  activeSection?: string;
  onNavigate?: (section: string) => void;
}

export default function PublicNavbar({
  activeSection,
  onNavigate,
}: PublicNavbarProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  // Detect scroll for sticky navbar styling
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navItems: NavItem[] = [
    { label: "Home", href: "#home", section: "home" },
    { label: "Menu & Ordering", href: "#menu", section: "menu" },
    { label: "About Us", href: "#about", section: "about" },
    { label: "Contact & Location", href: "#contact", section: "contact" },
  ];

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    section: string,
  ) => {
    e.preventDefault();
    setIsMobileMenuOpen(false);

    if (onNavigate) {
      onNavigate(section);
    } else {
      const element = document.getElementById(section);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
      } else {
        navigate(`/?section=${section}`);
      }
    }
  };

  return (
    <nav
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-[padding] duration-200 border-b",
        "bg-white/95 border-gray-200 text-slate-900 shadow-sm",
        "dark:bg-[#14110d]/95 dark:border-[#332a1b] dark:text-white dark:shadow-lg dark:shadow-black/30",
        isScrolled ? "py-1.5 backdrop-blur-xl" : "py-2 sm:py-2.5 backdrop-blur-md",
      )}
    >
      <div className="w-full max-w-[95%] xl:max-w-[1650px] 2xl:max-w-[1750px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-10 sm:h-11">
          {/* Logo / Brand Name (Compact Single Row) */}
          <Link to="/" className="inline-flex items-baseline gap-2 leading-none group py-0.5">
            <span className="font-serif italic font-bold text-lg sm:text-xl tracking-wide text-slate-900 dark:text-white group-hover:text-amber-700 dark:group-hover:text-[#eab308]">
              Yoni
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700 dark:text-[#eab308]">
              Restaurant
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = activeSection === item.section;
              return (
                <a
                  key={item.section}
                  href={item.href}
                  onClick={(e) => handleNavClick(e, item.section!)}
                  className={cn(
                    "text-xs sm:text-[13px] font-medium relative py-1 cursor-pointer",
                    isActive
                      ? "text-amber-700 dark:text-[#eab308] font-bold"
                      : "text-slate-700 dark:text-white/90 hover:text-amber-700 dark:hover:text-[#eab308]",
                  )}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute -bottom-0.5 left-0 right-0 h-0.5 bg-amber-600 dark:bg-[#eab308] rounded-full dark:shadow-[0_0_8px_#eab308]" />
                  )}
                </a>
              );
            })}
            <Link
              to="/track"
              className="text-xs sm:text-[13px] font-medium text-slate-700 dark:text-white/90 hover:text-amber-700 dark:hover:text-[#eab308] py-1"
            >
              Track Order
            </Link>
          </div>

          {/* Actions & Staff Login */}
          <div className="hidden md:flex items-center gap-2.5">
            <ThemeToggle variant="pill" size="sm" />

            <Link
              to="/admin/login"
              className="px-3.5 py-1.5 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold rounded-lg text-xs shadow-sm dark:shadow-[0_0_12px_rgba(234,179,8,0.28)]"
            >
              Staff Portal
            </Link>
          </div>

          {/* Mobile Menu & Theme Button */}
          <div className="md:hidden flex items-center gap-1.5">
            <ThemeToggle variant="icon" size="sm" />

            <Link
              to="/admin/login"
              className="px-2.5 py-1 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold rounded-lg text-[11px]"
            >
              Staff
            </Link>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle mobile menu"
              className="p-1.5 rounded-lg bg-gray-100 dark:bg-[#1c1812] border border-gray-200 dark:border-[#3d301c] text-slate-700 dark:text-white hover:bg-gray-200 dark:hover:bg-[#262016] cursor-pointer"
            >
              {isMobileMenuOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <Menu className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {isMobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 dark:border-[#332a1b] bg-white dark:bg-[#14110d] backdrop-blur-2xl shadow-2xl animate-in slide-in-from-top-2 duration-150">
          <div className="px-5 py-5 space-y-2.5">
            {navItems.map((item) => (
              <a
                key={item.section}
                href={item.href}
                onClick={(e) => handleNavClick(e, item.section!)}
                className={cn(
                  "block px-4 py-2.5 rounded-xl text-sm font-medium",
                  activeSection === item.section
                    ? "bg-[#eab308] text-[#1a1203] font-bold shadow-md"
                    : "text-slate-700 dark:text-white/90 hover:bg-gray-100 dark:hover:bg-[#1c1812] hover:text-amber-700 dark:hover:text-[#eab308]",
                )}
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/track"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-white/90 hover:bg-gray-100 dark:hover:bg-[#1c1812] hover:text-amber-700 dark:hover:text-[#eab308]"
            >
              Track Order
            </Link>

            <div className="pt-3 border-t border-gray-200 dark:border-[#332a1b] flex items-center justify-center text-xs text-slate-500 dark:text-white/70">
              <span className="text-amber-700 dark:text-[#eab308] font-semibold">
                Bole, Addis Ababa
              </span>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
