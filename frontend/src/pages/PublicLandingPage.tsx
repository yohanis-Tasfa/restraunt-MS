import { useState, useEffect } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { ChevronUp, ArrowRight } from "lucide-react";
import {
  customerSessionApi,
  ACTIVE_TABLE_STORAGE_KEY,
} from "../api/customer-session";
import PublicNavbar from "../components/public/PublicNavbar";
import Footer from "../components/public/Footer";
import HeroSection from "../components/public/HeroSection";
import HowItWorksSection from "../components/public/HowItWorksSection";
import MenuPreviewSection from "../components/public/MenuPreviewSection";
import AboutUsSection from "../components/public/AboutUsSection";
import GallerySection from "../components/public/GallerySection";
import ContactUsSection from "../components/public/ContactUsSection";
import PublicReservationModal from "../components/public/PublicReservationModal";

export default function PublicLandingPage() {
  const [searchParams] = useSearchParams();
  const sectionParam = searchParams.get("section");
  const reserveParam = searchParams.get("reserve");
  const [activeSection, setActiveSection] = useState("home");
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isReservationOpen, setIsReservationOpen] = useState(false);

  useEffect(() => {
    if (reserveParam === "1") {
      setIsReservationOpen(true);
    }
  }, [reserveParam]);
  const [activeTableSession, setActiveTableSession] = useState<{
    qrCode: string;
    tableNumber: string;
  } | null>(null);

  // Restore active table session banner if seated guest navigated to landing page
  useEffect(() => {
    try {
      const raw = localStorage.getItem(ACTIVE_TABLE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed?.qrCode) return;

      customerSessionApi
        .getSessionByQRCode(parsed.qrCode)
        .then((session) => {
          if (session?.status === "ACTIVE") {
            setActiveTableSession({
              qrCode: parsed.qrCode,
              tableNumber: session.table.number,
            });
          } else {
            localStorage.removeItem(ACTIVE_TABLE_STORAGE_KEY);
          }
        })
        .catch(() => {
          localStorage.removeItem(ACTIVE_TABLE_STORAGE_KEY);
        });
    } catch {
      // Ignore invalid localStorage payload
    }
  }, []);

  // Auto-scroll to section when requested (e.g., from navbar or anchor link)
  useEffect(() => {
    const targetSection =
      sectionParam ||
      (window.location.hash ? window.location.hash.replace("#", "") : null);

    if (targetSection) {
      const element = document.getElementById(targetSection);
      if (element) {
        setTimeout(() => {
          element.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 100);
      }
    }
  }, [sectionParam]);

  // Track active section and scroll metrics
  useEffect(() => {
    const handleScroll = () => {
      // Update scroll to top visibility
      setShowScrollTop(window.scrollY > 350);

      // Update scroll progress bar
      const totalScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      if (totalScroll > 0) {
        const progress = Math.min(
          100,
          Math.max(0, (window.scrollY / totalScroll) * 100),
        );
        setScrollProgress(progress);
      }

      // Track active section for navbar
      const sections = ["home", "menu", "about", "gallery", "contact"];
      const scrollPosition = window.scrollY + 120; // Offset for navbar

      for (const section of sections) {
        const element = document.getElementById(section);
        if (element) {
          const { offsetTop, offsetHeight } = element;
          if (
            scrollPosition >= offsetTop &&
            scrollPosition < offsetTop + offsetHeight
          ) {
            setActiveSection(section);
            break;
          }
        }
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleNavigate = (section: string) => {
    if (section === "home") {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const element = document.getElementById(section);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="min-h-screen bg-base-100 text-base-content dark:bg-[#0d111a] dark:text-white selection:bg-[#eab308] selection:text-black overflow-x-hidden">
      {/* Dynamic Scroll Progress Bar */}
      <div
        className="fixed top-0 left-0 z-50 h-[3px] bg-gradient-to-r from-[#eab308] via-[#fde68a] to-[#ca8a04] shadow-[0_0_12px_rgba(234,179,8,0.8)] pointer-events-none transition-all duration-75 ease-out"
        style={{ width: `${scrollProgress}%` }}
      />

      {/* Navigation */}
      <PublicNavbar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        onBookTable={() => setIsReservationOpen(true)}
      />

      {/* Active Seated Table Return Bar */}
      {activeTableSession && (
        <div className="fixed bottom-4 left-4 z-40 max-w-sm">
          <Link
            to={`/menu/table/${activeTableSession.qrCode}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0d111a]/95 hover:bg-[#141b2b] border border-[#eab308]/60 text-white text-xs font-bold shadow-2xl backdrop-blur-md transition-all"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Seated at Table {activeTableSession.tableNumber}</span>
            <span className="text-[#eab308] inline-flex items-center gap-1">
              Return to Table Menu <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      )}

      {/* Main Content Sections */}
      <main>
        {/* Home/Hero Section */}
        <HeroSection
          onViewMenu={() => handleNavigate("menu")}
          onBookTable={() => setIsReservationOpen(true)}
        />

        {/* How Ordering Works */}
        <HowItWorksSection onStartOrdering={() => handleNavigate("menu")} />

        {/* Menu Preview Section */}
        <MenuPreviewSection />

        {/* About Us Section */}
        <AboutUsSection />

        {/* Atmosphere & Dish Gallery */}
        <GallerySection />

        {/* Contact Section */}
        <ContactUsSection />
      </main>

      {/* Modern Floating Scroll-to-Top Button */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label="Scroll to top"
        title="Back to Top"
        className={`fixed bottom-6 right-6 z-40 w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-[#0d111a]/95 hover:bg-[#eab308] text-[#eab308] hover:text-[#1a1203] border border-[#eab308]/50 shadow-2xl backdrop-blur-md flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 cursor-pointer ${
          showScrollTop
            ? "opacity-100 translate-y-0 pointer-events-auto"
            : "opacity-0 translate-y-4 pointer-events-none"
        }`}
      >
        <ChevronUp className="w-5 h-5 sm:w-6 sm:h-6" />
      </button>

      {/* Footer */}
      <Footer />

      {/* Public Table Reservation Modal */}
      <PublicReservationModal
        open={isReservationOpen}
        onClose={() => setIsReservationOpen(false)}
      />
    </div>
  );
}
