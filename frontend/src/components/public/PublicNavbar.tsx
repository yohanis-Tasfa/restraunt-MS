import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Calendar, Menu, X } from "lucide-react";
import { cn } from "../../lib/utils";
import { ThemeToggle } from "../ui/ThemeToggle";
import { usePublicRestaurantConfig } from "../../hooks/usePublicRestaurantConfig";

interface NavItem {
  label: string;
  href: string;
  section?: string;
}

interface PublicNavbarProps {
  activeSection?: string;
  onNavigate?: (section: string) => void;
  onBookTable?: () => void;
}

export default function PublicNavbar({
  activeSection,
  onNavigate,
  onBookTable,
}: PublicNavbarProps) {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const { name, fullLocation } = usePublicRestaurantConfig();

  const nameParts = name.split(/\s+/);
  const brandPrimary = nameParts[0] || "Yoni";
  const brandSecondary = nameParts.slice(1).join(" ") || "Restaurant";

  const handleBookClick = () => {
    setIsMobileMenuOpen(false);
    if (onBookTable) {
      onBookTable();
    } else {
      navigate("/?reserve=1");
    }
  };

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
    { label: "Menu", href: "#menu", section: "menu" },
    { label: "About", href: "#about", section: "about" },
    { label: "Gallery", href: "#gallery", section: "gallery" },
    { label: "Contact", href: "#contact", section: "contact" },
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
        "dark:bg-[#0d111a] dark:border-[#283044] dark:text-white dark:shadow-lg dark:shadow-black/30",
        isScrolled ? "py-1.5 backdrop-blur-sm" : "py-2 sm:py-2.5 backdrop-blur-sm",
      )}
    >
      <div className="w-full max-w-[95%] xl:max-w-[1650px] 2xl:max-w-[1750px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-10 sm:h-11">
          {/* Logo / Brand Name (Compact Single Row) */}
          <Link to="/" className="inline-flex items-baseline gap-2 leading-none group py-0.5">
            <span className="font-serif italic font-bold text-lg sm:text-xl tracking-wide text-slate-900 dark:text-white group-hover:text-amber-700 dark:group-hover:text-[#eab308]">
              {brandPrimary}
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700 dark:text-[#eab308]">
              {brandSecondary}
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

          {/* Actions & Reserve CTA */}
          <div className="hidden md:flex items-center gap-2.5">
            <ThemeToggle variant="pill" size="sm" />

            <button
              type="button"
              onClick={handleBookClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold rounded-lg text-xs shadow-sm dark:shadow-[0_0_12px_rgba(234,179,8,0.28)] cursor-pointer transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Reserve a Table</span>
            </button>
          </div>

          {/* Mobile Menu & Theme Button */}
          <div className="md:hidden flex items-center gap-1.5">
            <ThemeToggle variant="icon" size="sm" />

            <button
              type="button"
              onClick={handleBookClick}
              className="px-2.5 py-1 bg-[#eab308] hover:bg-[#ca8a04] text-[#1a1203] font-bold rounded-lg text-[11px] cursor-pointer"
            >
              Reserve
            </button>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle mobile menu"
              className="p-1.5 rounded-lg bg-gray-100 dark:bg-[#141b2b] border border-gray-200 dark:border-[#283044] text-slate-700 dark:text-white hover:bg-gray-200 dark:hover:bg-[#1e273b] cursor-pointer"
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
        <div className="md:hidden border-t border-gray-200 dark:border-[#283044] bg-white dark:bg-[#0d111a] shadow-2xl animate-in slide-in-from-top-2 duration-150">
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
                    : "text-slate-700 dark:text-white/90 hover:bg-gray-100 dark:hover:bg-[#141b2b] hover:text-amber-700 dark:hover:text-[#eab308]",
                )}
              >
                {item.label}
              </a>
            ))}
            <Link
              to="/track"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block px-4 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-white/90 hover:bg-gray-100 dark:hover:bg-[#141b2b] hover:text-amber-700 dark:hover:text-[#eab308]"
            >
              Track Order
            </Link>

            <div className="pt-3 border-t border-gray-200 dark:border-[#283044] flex items-center justify-center text-xs text-slate-500 dark:text-white/70">
              <span className="text-amber-700 dark:text-[#eab308] font-semibold">
                {fullLocation}
              </span>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
