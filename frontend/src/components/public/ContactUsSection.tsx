import {
  Phone,
  Mail,
  MapPin,
  Clock,
  Send,
  ChevronRight,
  Navigation,
} from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import apiClient from "../../api/client";
import { usePublicRestaurantConfig } from "../../hooks/usePublicRestaurantConfig";
import GoldWaveDivider from "./GoldWaveDivider";

export default function ContactUsSection() {
  const { name, phone, phoneHref, email, address, fullLocation, hoursRange } =
    usePublicRestaurantConfig();
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      await apiClient.post("/contact", formData);
      toast.success("Message sent! We'll get back to you soon.");
      setFormData({ name: "", email: "", phone: "", message: "" });
    } catch (error: any) {
      toast.error(
        error?.response?.data?.message ||
          "Failed to send message. Please try again or call us directly.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <section
      id="contact"
      className="py-16 sm:py-20 pb-20 sm:pb-24 scroll-mt-20 relative overflow-hidden bg-base-200 text-base-content"
    >
      {/* Decorative Background */}
      <div className="absolute inset-0 pointer-events-none opacity-20">
        <div className="absolute top-20 left-20 w-96 h-96 bg-brand/12 rounded-full blur-[140px]" />
        <div className="absolute bottom-20 right-20 w-72 h-72 bg-brand/12 rounded-full blur-[140px]" />
      </div>

      <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 backdrop-blur-sm border border-brand/35 bg-brand/10 rounded-full mb-3">
            <span className="font-bold text-xs uppercase tracking-[0.2em] text-amber-700 dark:text-brand">
              Contact & Location
            </span>
          </div>
          <h2 className="text-3xl md:text-5xl font-serif font-black mb-3 tracking-tight text-base-content drop-shadow-sm dark:drop-shadow-2xl">
            Get in{" "}
            <span className="text-amber-700 dark:text-brand drop-shadow-[0_0_25px_rgba(234,179,8,0.3)]">
              Touch
            </span>
          </h2>
          <p className="text-sm sm:text-base max-w-xl mx-auto text-base-content/75 leading-relaxed">
            Have questions or want to make a reservation? Visit our dining hall
            or reach out anytime.
          </p>
        </div>

        {/* 4 Info Cards (2x2 compact grid on mobile, 4-across on desktop) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4 mb-6 sm:mb-8">
          {/* Phone */}
          <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-base-100 border border-base-300 dark:border-line hover:border-brand/50 transition flex items-center gap-2 sm:gap-3.5 shadow-sm hover:shadow-md min-w-0">
            <div className="p-1.5 sm:p-2.5 bg-amber-500/15 rounded-lg sm:rounded-xl border border-amber-500/30 text-amber-700 dark:text-brand flex-shrink-0">
              <Phone className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] sm:text-[11px] uppercase tracking-wider font-bold text-base-content/60 truncate">
                Phone & Call
              </div>
              <a
                href={phoneHref}
                className="text-[11px] sm:text-sm font-semibold text-base-content hover:text-amber-700 dark:hover:text-brand transition truncate block"
              >
                {phone}
              </a>
            </div>
          </div>

          {/* Email */}
          <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-base-100 border border-base-300 dark:border-line hover:border-brand/50 transition flex items-center gap-2 sm:gap-3.5 shadow-sm hover:shadow-md min-w-0">
            <div className="p-1.5 sm:p-2.5 bg-amber-500/15 rounded-lg sm:rounded-xl border border-amber-500/30 text-amber-700 dark:text-brand flex-shrink-0">
              <Mail className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] sm:text-[11px] uppercase tracking-wider font-bold text-base-content/60 truncate">
                Email Support
              </div>
              {email ? (
                <a
                  href={`mailto:${email}`}
                  title={email}
                  className="text-[11px] sm:text-sm font-semibold text-base-content hover:text-amber-700 dark:hover:text-brand transition truncate block"
                >
                  {email}
                </a>
              ) : (
                <span className="text-[11px] sm:text-xs font-semibold text-base-content/75 truncate block">
                  Use message form
                </span>
              )}
            </div>
          </div>

          {/* Location */}
          <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-base-100 border border-base-300 dark:border-line hover:border-brand/50 transition flex items-center gap-2 sm:gap-3.5 shadow-sm hover:shadow-md min-w-0">
            <div className="p-1.5 sm:p-2.5 bg-amber-500/15 rounded-lg sm:rounded-xl border border-amber-500/30 text-amber-700 dark:text-brand flex-shrink-0">
              <MapPin className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] sm:text-[11px] uppercase tracking-wider font-bold text-base-content/60 truncate">
                Dining Hall
              </div>
              <p className="text-[11px] sm:text-xs font-semibold text-base-content truncate" title={fullLocation}>
                {address}
              </p>
            </div>
          </div>

          {/* Opening Hours */}
          <div className="rounded-xl sm:rounded-2xl p-2.5 sm:p-4 bg-base-100 border border-base-300 dark:border-line hover:border-brand/50 transition flex items-center gap-2 sm:gap-3.5 shadow-sm hover:shadow-md min-w-0">
            <div className="p-1.5 sm:p-2.5 bg-amber-500/15 rounded-lg sm:rounded-xl border border-amber-500/30 text-amber-700 dark:text-brand flex-shrink-0">
              <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[9px] sm:text-[11px] uppercase tracking-wider font-bold text-base-content/60 truncate">
                Service Hours
              </div>
              <p className="text-[11px] sm:text-xs font-semibold text-base-content truncate" title={`Daily: ${hoursRange}`}>
                Daily: {hoursRange}
              </p>
            </div>
          </div>
        </div>

        {/* 2-Column Side-by-Side: Form on Left, Integrated Map on Right */}
        <div className="grid lg:grid-cols-12 gap-8 items-stretch">
          {/* Contact Form - 6 cols */}
          <div className="lg:col-span-6 rounded-3xl p-6 sm:p-8 bg-base-100 border border-base-300 dark:border-line shadow-lg dark:shadow-2xl flex flex-col justify-between">
            <div>
              <h3 className="text-xl sm:text-2xl font-bold mb-1.5 text-base-content">
                Send us a Message
              </h3>
              <p className="text-xs sm:text-sm text-base-content/70 mb-6">
                Fill out the form below and our team will get back to you
                shortly.
              </p>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="name"
                      className="block text-xs font-semibold uppercase tracking-wider text-base-content/80 mb-1.5"
                    >
                      Full Name
                    </label>
                    <input
                      type="text"
                      id="name"
                      name="name"
                      value={formData.name}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-2.5 bg-base-200/60 dark:bg-surface border border-base-300 dark:border-line rounded-xl text-base-content placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand transition text-sm"
                      placeholder="Your name"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="email"
                      className="block text-xs font-semibold uppercase tracking-wider text-base-content/80 mb-1.5"
                    >
                      Email Address
                    </label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      className="w-full px-4 py-2.5 bg-base-200/60 dark:bg-surface border border-base-300 dark:border-line rounded-xl text-base-content placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand transition text-sm"
                      placeholder="your.email@example.com"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="phone"
                    className="block text-xs font-semibold uppercase tracking-wider text-base-content/80 mb-1.5"
                  >
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    className="w-full px-4 py-2.5 bg-base-200/60 dark:bg-surface border border-base-300 dark:border-line rounded-xl text-base-content placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand transition text-sm"
                    placeholder="+251 9XX XXX XXX"
                  />
                </div>

                <div>
                  <label
                    htmlFor="message"
                    className="block text-xs font-semibold uppercase tracking-wider text-base-content/80 mb-1.5"
                  >
                    Message
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    value={formData.message}
                    onChange={handleChange}
                    required
                    rows={4}
                    className="w-full px-4 py-2.5 bg-base-200/60 dark:bg-surface border border-base-300 dark:border-line rounded-xl text-base-content placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand transition resize-none text-sm"
                    placeholder="Tell us how we can assist you..."
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3 px-6 bg-brand hover:bg-brand-hover text-brand-ink font-bold rounded-xl shadow-md hover:shadow-lg shadow-brand/25 transition duration-200 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-sm"
                >
                  {isSubmitting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-brand-ink border-t-transparent rounded-full animate-spin" />
                      <span>Sending...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4 text-brand-ink" />
                      <span>Send Message</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>

          {/* Integrated Interactive Map - 6 cols, matching height */}
          <div className="lg:col-span-6 rounded-3xl overflow-hidden bg-base-100 border border-base-300 dark:border-line shadow-lg dark:shadow-2xl flex flex-col relative min-h-[420px]">
            <div className="relative flex-1 w-full h-full min-h-[340px]">
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3940.7283682323223!2d38.78410537478007!3d8.997123291062934!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x164b8502fe44f345%3A0x209cbe597069517f!2sEdna%20Mall!5e0!3m2!1sen!2set!4v1791090507035!5m2!1sen!2set"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-full min-h-[340px] filter grayscale-[15%] contrast-[1.05]"
                title="Restaurant Location Map"
              />
            </div>

            {/* Map footer strip with quick direction link */}
            <div className="p-4 bg-base-200 dark:bg-surface border-t border-base-300 dark:border-line flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="font-semibold text-base-content">
                  {name}
                </span>
                <span className="text-base-content/70">
                  &bull; {fullLocation}
                </span>
              </div>
              <a
                href="https://www.google.com/maps/dir//Bole+Road,+Addis+Ababa,+Ethiopia"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand/15 text-amber-700 dark:text-brand border border-brand/35 hover:bg-brand hover:text-brand-ink font-bold text-xs transition duration-200"
              >
                <Navigation className="w-3.5 h-3.5" />
                <span>Get Directions</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      <GoldWaveDivider />
    </section>
  );
}
