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
import { usePublicRestaurantConfig } from "../../hooks/usePublicRestaurantConfig";

export default function Footer() {
  const currentYear = new Date().getFullYear();
  const { name, phone, phoneHref, email, address, city, hoursRange, isOpen } =
    usePublicRestaurantConfig();

  const nameParts = name.split(/\s+/);
  const brandPrimary = nameParts[0] || "Yoni";
  const brandSecondary = nameParts.slice(1).join(" ") || "Restaurant";

  return (
    <footer className="bg-base-200 text-base-content border-t border-base-300 dark:bg-[#0d111a] dark:text-white dark:border-[#283044] relative overflow-hidden">
      <div className="w-full px-4 sm:px-6 md:px-8 lg:px-10 xl:px-12 pt-7 sm:pt-9 pb-6 sm:pb-7 relative z-10">
        {/* Main 4-Column Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6 lg:gap-8 pb-6 border-b border-base-300 dark:border-[#283044]">
          {/* Column 1: Brand Story (4 cols) */}
          <div className="lg:col-span-4 xl:col-span-4 space-y-2.5">
            <Link to="/" className="inline-flex items-center gap-2.5 group">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 dark:bg-[#eab308]/15 border border-amber-500/30 dark:border-[#eab308]/50 flex items-center justify-center text-amber-700 dark:text-[#eab308] dark:shadow-[0_0_15px_rgba(234,179,8,0.25)]">
                <ChefHat className="w-5 h-5 text-amber-700 dark:text-[#eab308]" />
              </div>
              <div className="flex flex-col leading-tight">
                <span className="font-serif italic font-black text-xl sm:text-2xl text-slate-900 dark:text-white tracking-wide">
                  {brandPrimary}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700 dark:text-[#eab308] dark:drop-shadow-[0_0_6px_rgba(234,179,8,0.45)]">
                  {brandSecondary}
                </span>
              </div>
            </Link>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-white/80 leading-relaxed font-normal max-w-sm">
              Experience the rich flavors of traditional Ethiopian heritage and
              contemporary global cuisine, crafted with fresh local ingredients
              and authentic passion.
            </p>

            {/* Direct Contact Shortcuts (replaces generic placeholder social links) */}
            <div className="pt-0.5 flex flex-wrap items-center gap-2">
              <a
                href={phoneHref}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-slate-700 hover:bg-amber-600 hover:text-white hover:border-amber-600 dark:bg-[#141b2b] dark:border-[#283044] dark:text-white dark:hover:text-[#1a1203] dark:hover:bg-[#eab308] dark:hover:border-[#eab308] text-xs font-semibold shadow-2xs transition-colors"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call Us</span>
              </a>
              <a
                href="https://www.google.com/maps/dir//Bole+Road,+Addis+Ababa,+Ethiopia"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-gray-200 text-slate-700 hover:bg-amber-600 hover:text-white hover:border-amber-600 dark:bg-[#141b2b] dark:border-[#283044] dark:text-white dark:hover:text-[#1a1203] dark:hover:bg-[#eab308] dark:hover:border-[#eab308] text-xs font-semibold shadow-2xs transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>Directions</span>
              </a>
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
                    {address}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-white/65 mt-0.5">
                    {city}, Ethiopia
                  </p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:bg-[#eab308]/15 dark:border-[#eab308]/30 dark:text-[#eab308] flex-shrink-0 mt-0.5">
                  <Phone className="w-3.5 h-3.5" />
                </div>
                <div>
                  <a
                    href={phoneHref}
                    className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white hover:text-amber-700 dark:hover:text-[#eab308] leading-tight block"
                  >
                    {phone}
                  </a>
                  <p className="text-[11px] text-slate-500 dark:text-white/65 mt-0.5">
                    Direct line for reservations
                  </p>
                </div>
              </li>

              {email && (
                <li className="flex items-start gap-2.5">
                  <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:bg-[#eab308]/15 dark:border-[#eab308]/30 dark:text-[#eab308] flex-shrink-0 mt-0.5">
                    <Mail className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <a
                      href={`mailto:${email}`}
                      className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white hover:text-amber-700 dark:hover:text-[#eab308] leading-tight block truncate max-w-[220px]"
                    >
                      {email}
                    </a>
                    <p className="text-[11px] text-slate-500 dark:text-white/65 mt-0.5">
                      Customer support &amp; catering
                    </p>
                  </div>
                </li>
              )}
            </ul>
          </div>

          {/* Column 4: Opening Hours & Service (3 cols) */}
          <div className="lg:col-span-3 space-y-2">
            <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-wide relative inline-block pb-1 after:w-6 after:h-0.5 after:bg-amber-600 dark:after:bg-[#eab308] after:absolute after:bottom-0 after:left-0">
              Opening Hours
            </h4>
            <div className="p-3 sm:p-3.5 rounded-xl bg-white border border-gray-200 dark:bg-[#141b2b] dark:border-[#283044] space-y-2 mt-0.5 shadow-sm">
              <div className="flex items-start gap-2.5">
                <Clock className="w-3.5 h-3.5 text-amber-700 dark:text-[#eab308] flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-500 dark:text-white/60 uppercase tracking-wider text-[10px]">
                    Open Daily
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                    {hoursRange}
                  </p>
                </div>
              </div>

              <div className="h-px bg-gray-200 dark:bg-[#283044]" />

              {/* Live open/closed status pill */}
              <div className="pt-0.5 flex flex-wrap items-center gap-2">
                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${
                    isOpen
                      ? "bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-700/50 dark:text-emerald-300"
                      : "bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-700/50 dark:text-rose-300"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isOpen ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
                    }`}
                  />
                  <span>{isOpen ? "Open Now" : "Currently Closed"}</span>
                </div>
                <span className="text-[10px] font-semibold text-slate-500 dark:text-white/65">
                  Dine-in, Takeaway &amp; Delivery
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-white/65">
          <p>
            &copy; {currentYear}{" "}
            <span className="text-slate-900 dark:text-white font-semibold">
              {name}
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
