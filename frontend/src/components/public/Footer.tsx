import { Link } from "react-router-dom";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  ChefHat,
  ArrowRight,
  ShieldCheck,
} from "lucide-react";

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-base-200 text-base-content border-t border-base-300 dark:bg-[#14110d] dark:text-white dark:border-[#332a1b] relative overflow-hidden">
      {/* Subtle Ambient Gold Glow */}
      <div className="hidden dark:block absolute top-0 left-1/2 -translate-x-1/2 w-full h-24 bg-[#eab308]/10 blur-[100px] pointer-events-none" />

      <div className="w-full px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-7 sm:pt-9 pb-6 sm:pb-7 relative z-10">
        {/* Main 4-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 lg:gap-8 pb-6 border-b border-base-300 dark:border-[#332a1b]">
          {/* Column 1: Brand Story (4 cols) */}
          <div className="lg:col-span-4 xl:col-span-4 space-y-2.5">
            <Link to="/" className="inline-flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 dark:bg-[#eab308]/15 border border-amber-500/30 dark:border-[#eab308]/50 flex items-center justify-center text-amber-700 dark:text-[#eab308] dark:shadow-[0_0_15px_rgba(234,179,8,0.25)]">
                <ChefHat className="w-5 h-5 text-amber-700 dark:text-[#eab308]" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="font-serif italic font-black text-xl sm:text-2xl text-slate-900 dark:text-white tracking-wide">
                  Yoni
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700 dark:text-[#eab308] dark:drop-shadow-[0_0_6px_rgba(234,179,8,0.45)]">
                  Restaurant
                </span>
              </div>
            </Link>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-white/80 leading-relaxed font-normal max-w-sm">
              Experience the rich flavors of traditional Ethiopian heritage and
              contemporary global cuisine, crafted with fresh local ingredients
              and authentic passion.
            </p>

            {/* Social Icons */}
            <div className="pt-0.5">
              <p className="text-[11px] uppercase tracking-wider font-bold text-slate-500 dark:text-white/60 mb-2">
                Connect With Us
              </p>
              <div className="flex items-center gap-2">
                {/* Facebook */}
                <a
                  href="https://facebook.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="w-8 h-8 rounded-lg bg-white border border-gray-200 text-slate-700 hover:bg-amber-600 hover:text-white hover:border-amber-600 dark:bg-[#1c1812] dark:border-[#3d301c] dark:text-white dark:hover:text-[#1a1203] dark:hover:bg-[#eab308] dark:hover:border-[#eab308] flex items-center justify-center shadow-2xs"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                </a>

                {/* Instagram */}
                <a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="w-8 h-8 rounded-lg bg-white border border-gray-200 text-slate-700 hover:bg-amber-600 hover:text-white hover:border-amber-600 dark:bg-[#1c1812] dark:border-[#3d301c] dark:text-white dark:hover:text-[#1a1203] dark:hover:bg-[#eab308] dark:hover:border-[#eab308] flex items-center justify-center shadow-2xs"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                </a>

                {/* X / Twitter */}
                <a
                  href="https://twitter.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Twitter"
                  className="w-8 h-8 rounded-lg bg-white border border-gray-200 text-slate-700 hover:bg-amber-600 hover:text-white hover:border-amber-600 dark:bg-[#1c1812] dark:border-[#3d301c] dark:text-white dark:hover:text-[#1a1203] dark:hover:bg-[#eab308] dark:hover:border-[#eab308] flex items-center justify-center shadow-2xs"
                >
                  <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                  </svg>
                </a>
              </div>
            </div>
          </div>

          {/* Column 2: Quick Links (2 cols) */}
          <div className="lg:col-span-2 space-y-2">
            <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-wide relative inline-block pb-1 after:w-6 after:h-0.5 after:bg-amber-600 dark:after:bg-[#eab308] after:absolute after:bottom-0 after:left-0">
              Navigation
            </h4>
            <ul className="space-y-1.5 text-xs sm:text-sm pt-0.5">
              <li>
                <Link
                  to="/?section=home"
                  className="text-slate-600 dark:text-white/80 hover:text-amber-700 dark:hover:text-[#eab308] flex items-center gap-1.5 group"
                >
                  <span className="text-amber-700 dark:text-[#eab308] opacity-0 group-hover:opacity-100">
                    &rsaquo;
                  </span>
                  <span>Home</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/?section=menu"
                  className="text-slate-600 dark:text-white/80 hover:text-amber-700 dark:hover:text-[#eab308] flex items-center gap-1.5 group"
                >
                  <span className="text-amber-700 dark:text-[#eab308] opacity-0 group-hover:opacity-100">
                    &rsaquo;
                  </span>
                  <span>Menu & Ordering</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/track"
                  className="text-slate-600 dark:text-white/80 hover:text-amber-700 dark:hover:text-[#eab308] flex items-center gap-1.5 group"
                >
                  <span className="text-amber-700 dark:text-[#eab308] opacity-0 group-hover:opacity-100">
                    &rsaquo;
                  </span>
                  <span>Track Order</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/?section=about"
                  className="text-slate-600 dark:text-white/80 hover:text-amber-700 dark:hover:text-[#eab308] flex items-center gap-1.5 group"
                >
                  <span className="text-amber-700 dark:text-[#eab308] opacity-0 group-hover:opacity-100">
                    &rsaquo;
                  </span>
                  <span>About Us</span>
                </Link>
              </li>
              <li>
                <Link
                  to="/?section=contact"
                  className="text-slate-600 dark:text-white/80 hover:text-amber-700 dark:hover:text-[#eab308] flex items-center gap-1.5 group"
                >
                  <span className="text-amber-700 dark:text-[#eab308] opacity-0 group-hover:opacity-100">
                    &rsaquo;
                  </span>
                  <span>Contact & Location</span>
                </Link>
              </li>
              <li className="pt-1">
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-600 hover:text-white dark:bg-[#eab308]/15 dark:border-[#eab308]/40 dark:text-[#eab308] dark:hover:bg-[#eab308] dark:hover:text-[#1a1203] font-bold text-xs shadow-2xs"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Staff Portal</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Contact Details (3 cols) */}
          <div className="lg:col-span-3 space-y-2">
            <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-wide relative inline-block pb-1 after:w-6 after:h-0.5 after:bg-amber-600 dark:after:bg-[#eab308] after:absolute after:bottom-0 after:left-0">
              Visit & Inquiries
            </h4>
            <ul className="space-y-2 pt-0.5">
              <li className="flex items-start gap-2.5">
                <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:bg-[#eab308]/15 dark:border-[#eab308]/30 dark:text-[#eab308] flex-shrink-0 mt-0.5">
                  <MapPin className="w-3.5 h-3.5" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white leading-tight">
                    Bole Road, Addis Ababa
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-white/65 mt-0.5">
                    Near Edna Mall, Fine Dining District
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:bg-[#eab308]/15 dark:border-[#eab308]/30 dark:text-[#eab308] flex-shrink-0 mt-0.5">
                  <Phone className="w-3.5 h-3.5" />
                </div>
                <div>
                  <a
                    href="tel:+251965324292"
                    className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white hover:text-amber-700 dark:hover:text-[#eab308] leading-tight block"
                  >
                    +251 965 324 292
                  </a>
                  <p className="text-[11px] text-slate-500 dark:text-white/65 mt-0.5">
                    Direct line for reservations
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:bg-[#eab308]/15 dark:border-[#eab308]/30 dark:text-[#eab308] flex-shrink-0 mt-0.5">
                  <Mail className="w-3.5 h-3.5" />
                </div>
                <div>
                  <a
                    href="mailto:yohanistesfa457@gmail.com"
                    className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white hover:text-amber-700 dark:hover:text-[#eab308] leading-tight block truncate max-w-[220px]"
                  >
                    yohanistesfa457@gmail.com
                  </a>
                  <p className="text-[11px] text-slate-500 dark:text-white/65 mt-0.5">
                    Customer support & catering
                  </p>
                </div>
              </li>
            </ul>
          </div>

          {/* Column 4: Opening Hours & Service (3 cols) */}
          <div className="lg:col-span-3 space-y-2">
            <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-wide relative inline-block pb-1 after:w-6 after:h-0.5 after:bg-amber-600 dark:after:bg-[#eab308] after:absolute after:bottom-0 after:left-0">
              Opening Hours
            </h4>
            <div className="p-3 sm:p-3.5 rounded-xl bg-white border border-gray-200 dark:bg-[#1c1812] dark:border-[#332a1b] space-y-2 mt-0.5 shadow-sm">
              <div className="flex items-start gap-2.5">
                <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308] flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-500 dark:text-white/60 uppercase tracking-wider text-[10px]">
                    Monday &ndash; Friday
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    11:00 AM &ndash; 11:00 PM
                  </p>
                </div>
              </div>

              <div className="h-px bg-gray-200 dark:bg-[#332a1b]" />

              <div className="flex items-start gap-2.5">
                <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308] flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-500 dark:text-white/60 uppercase tracking-wider text-[10px]">
                    Saturday &ndash; Sunday
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-amber-700 dark:text-[#eab308] mt-0.5">
                    10:00 AM &ndash; 12:00 AM
                  </p>
                </div>
              </div>

              {/* Service status pill */}
              <div className="pt-0.5">
                <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 dark:bg-[#eab308]/15 dark:border-[#eab308]/30 text-[10px] font-bold dark:text-[#eab308]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Dine-in, Takeaway & Delivery</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-white/65">
          <p>
            &copy; {currentYear}{" "}
            <span className="text-slate-900 dark:text-white font-semibold">
              Yoni Restaurant
            </span>
            . All rights reserved.
          </p>
          <div className="flex items-center gap-4 sm:gap-6">
            <Link
              to="/?section=menu"
              className="hover:text-amber-700 dark:hover:text-[#eab308]"
            >
              Order Online
            </Link>
            <span className="text-slate-300 dark:text-white/30">&bull;</span>
            <Link
              to="/track"
              className="hover:text-amber-700 dark:hover:text-[#eab308]"
            >
              Track Delivery
            </Link>
            <span className="text-slate-300 dark:text-white/30">&bull;</span>
            <Link
              to="/?section=contact"
              className="hover:text-amber-700 dark:hover:text-[#eab308]"
            >
              Directions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
