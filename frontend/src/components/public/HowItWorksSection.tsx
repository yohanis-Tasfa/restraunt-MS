import { UtensilsCrossed, ShoppingBag, ChefHat } from "lucide-react";

const STEPS = [
  {
    number: "01",
    title: "Browse the Menu",
    description:
      "Explore traditional Ethiopian dishes, grills, burgers, and fresh drinks with live availability.",
    icon: UtensilsCrossed,
  },
  {
    number: "02",
    title: "Pick How You Dine",
    description:
      "Add dishes to your cart and order from your table QR or PIN, for pickup, or for delivery.",
    icon: ShoppingBag,
  },
  {
    number: "03",
    title: "Freshly Prepared",
    description:
      "Your order goes straight to our kitchen and is prepared fresh to order with warm hospitality.",
    icon: ChefHat,
  },
] as const;

export default function HowItWorksSection() {
  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-heading"
      className="py-12 sm:py-14 relative overflow-hidden bg-base-100 text-base-content border-t border-base-300 dark:border-[#283044]"
    >
      <div className="w-full max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="text-center max-w-xl mx-auto mb-8 sm:mb-10">
          <div className="inline-flex items-center px-3.5 py-1 border border-[#eab308]/35 bg-[#eab308]/10 rounded-full mb-3">
            <span className="font-bold text-[11px] uppercase tracking-[0.2em] text-amber-700 dark:text-[#eab308]">
              How It Works
            </span>
          </div>
          <h2
            id="how-it-works-heading"
            className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold tracking-tight text-base-content"
          >
            From Our Kitchen to{" "}
            <span className="text-amber-700 dark:text-[#eab308]">Your Table</span>
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="relative rounded-2xl p-5 sm:p-6 bg-base-200/70 dark:bg-[#141b2b] border border-base-300 dark:border-[#283044] hover:border-[#eab308]/50 transition-colors duration-200 flex items-start gap-4"
              >
                <div className="flex-shrink-0 w-11 h-11 rounded-xl bg-amber-500/10 dark:bg-[#eab308]/10 border border-amber-500/25 dark:border-[#eab308]/35 flex items-center justify-center text-amber-700 dark:text-[#eab308]">
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1 pr-6">
                  <h3 className="text-base sm:text-lg font-bold text-base-content mb-1">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-base-content/70 leading-relaxed">
                    {step.description}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="absolute top-4 right-5 text-xs font-extrabold tracking-widest text-amber-700/50 dark:text-[#eab308]/45"
                >
                  {step.number}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
