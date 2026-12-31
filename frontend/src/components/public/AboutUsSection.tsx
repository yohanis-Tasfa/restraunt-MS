import { Award, Heart, Users, Clock } from "lucide-react";
import restaurantImage from "../../assets/reartaunt image.png";

export default function AboutUsSection() {
  return (
    <section
      id="about"
      className="py-20 scroll-mt-20 relative overflow-hidden bg-base-100 text-base-content border-t border-base-300 dark:border-[#283044]"
    >
      {/* Decorative Background Elements */}
      <div className="absolute inset-0 pointer-events-none opacity-20">
        <div className="absolute top-20 left-20 w-96 h-96 bg-[#eab308]/12 rounded-full blur-[140px]" />
        <div className="absolute bottom-20 right-20 w-72 h-72 bg-[#eab308]/12 rounded-full blur-[140px]" />
      </div>

      <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* Section Header */}
        <div className="text-center mb-16">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 backdrop-blur-sm border border-[#eab308]/35 bg-[#eab308]/10 rounded-full mb-4">
            <span className="font-bold text-xs uppercase tracking-[0.2em] text-amber-700 dark:text-[#eab308]">
              About Us
            </span>
          </div>
          <h2 className="text-3xl md:text-5xl font-serif font-black mb-4 tracking-tight text-base-content drop-shadow-sm dark:drop-shadow-2xl">
            Where{" "}
            <span className="text-amber-700 dark:text-[#eab308] drop-shadow-[0_0_25px_rgba(234,179,8,0.3)]">
              Tradition Meets Innovation
            </span>
          </h2>
          <p className="text-base sm:text-lg max-w-3xl mx-auto text-base-content/75 leading-relaxed">
            A modern culinary destination celebrating Ethiopian heritage
            alongside global flavors in a contemporary, world-class setting.
          </p>
        </div>

        {/* Main Content Grid */}
        <div className="grid lg:grid-cols-2 gap-12 items-center mb-12">
          {/* Left: Image/Visual */}
          <div className="relative">
            <div className="aspect-[4/3] rounded-3xl overflow-hidden shadow-2xl border border-base-300 dark:border-[#283044]">
              <img
                src={restaurantImage}
                alt="Restaurant Interior"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
            </div>

            {/* Floating Stats Card */}
            <div className="absolute bottom-3 right-3 sm:-bottom-5 sm:-right-4 bg-base-100/95 dark:bg-[#0d111a]/95 border-2 border-amber-500/40 dark:border-[#eab308]/50 rounded-2xl p-3.5 sm:p-5 shadow-xl dark:shadow-2xl dark:shadow-black/80">
              <div className="flex items-center gap-4 sm:gap-6">
                <div className="text-center">
                  <div className="text-2xl sm:text-3xl font-extrabold text-amber-700 dark:text-[#eab308] drop-shadow-[0_0_10px_rgba(234,179,8,0.35)]">
                    10+
                  </div>
                  <div className="text-[10px] sm:text-xs uppercase font-semibold text-base-content/60 mt-0.5">
                    Years of Taste
                  </div>
                </div>
                <div className="h-8 sm:h-10 w-px bg-base-300 dark:bg-[#283044]" />
                <div className="text-center">
                  <div className="text-2xl sm:text-3xl font-extrabold text-amber-700 dark:text-[#eab308] drop-shadow-[0_0_10px_rgba(234,179,8,0.35)]">
                    50K+
                  </div>
                  <div className="text-[10px] sm:text-xs uppercase font-semibold text-base-content/60 mt-0.5">
                    Happy Guests
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Story Content */}
          <div className="space-y-6 lg:pl-6">
            <div>
              <h3 className="text-2xl sm:text-3xl font-bold mb-3 text-base-content">
                Ethiopian Heritage, Global Excellence
              </h3>
              <p className="leading-relaxed text-base-content/75 text-sm sm:text-base mb-3.5">
                Founded in 2014, we've redefined dining by seamlessly blending
                Ethiopia's rich culinary traditions with contemporary
                international cuisine. Our restaurant embodies modern
                sophistication while honoring the timeless flavors and communal
                spirit of Ethiopian culture.
              </p>
              <p className="leading-relaxed text-base-content/75 text-sm sm:text-base">
                From traditional injera-based dishes to modern fusion creations
                and international favorites, every plate reflects our commitment
                to quality, innovation, and cultural authenticity in a sleek,
                upscale environment designed for today's global palate.
              </p>
            </div>

            {/* Core Values - 2x2 Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="flex gap-3.5 items-start bg-base-200 border border-base-300 dark:border-[#283044] rounded-2xl p-4 shadow-sm">
                <div className="flex-shrink-0 w-10 h-10 bg-amber-500/15 border border-amber-500/30 rounded-xl flex items-center justify-center text-amber-700 dark:text-[#eab308]">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-base-content text-sm mb-0.5">
                    World-Class Standards
                  </h4>
                  <p className="text-xs text-base-content/70 leading-relaxed">
                    Modern facilities and international service excellence.
                  </p>
                </div>
              </div>

              <div className="flex gap-3.5 items-start bg-base-200 border border-base-300 dark:border-[#283044] rounded-2xl p-4 shadow-sm">
                <div className="flex-shrink-0 w-10 h-10 bg-amber-500/15 border border-amber-500/30 rounded-xl flex items-center justify-center text-amber-700 dark:text-[#eab308]">
                  <Heart className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-base-content text-sm mb-0.5">
                    Fresh & Authentic
                  </h4>
                  <p className="text-xs text-base-content/70 leading-relaxed">
                    Locally sourced organic ingredients and spices.
                  </p>
                </div>
              </div>

              <div className="flex gap-3.5 items-start bg-base-200 border border-base-300 dark:border-[#283044] rounded-2xl p-4 shadow-sm">
                <div className="flex-shrink-0 w-10 h-10 bg-amber-500/15 border border-amber-500/30 rounded-xl flex items-center justify-center text-amber-700 dark:text-[#eab308]">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-base-content text-sm mb-0.5">
                    Modern Atmosphere
                  </h4>
                  <p className="text-xs text-base-content/70 leading-relaxed">
                    Sophisticated décor, warm lighting and ambient music.
                  </p>
                </div>
              </div>

              <div className="flex gap-3.5 items-start bg-base-200 border border-base-300 dark:border-[#283044] rounded-2xl p-4 shadow-sm">
                <div className="flex-shrink-0 w-10 h-10 bg-yellow-500/15 border border-yellow-500/30 rounded-xl flex items-center justify-center text-yellow-700 dark:text-yellow-400">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-base-content text-sm mb-0.5">
                    Tradition Reimagined
                  </h4>
                  <p className="text-xs text-base-content/70 leading-relaxed">
                    Classic recipes with contemporary culinary flair.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
