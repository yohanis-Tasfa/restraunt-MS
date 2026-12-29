import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface VariantSeed {
  name: string;
  price: number;
}

interface AddonSeed {
  name: string;
  price: number;
}

interface MenuItemSeed {
  category: string;
  name: string;
  description: string;
  price: number;
  preparationTime: number;
  image?: string | null;
  isSpicy: boolean;
  isVegetarian: boolean;
  variants?: VariantSeed[];
  addons?: AddonSeed[];
}

// Verified cooked dish photos stored locally in frontend/public/images/menu/<slug>.jpg.
// Items without a verified photo yet are set to null (clears any old mismatched sample URLs).
const AVAILABLE_IMAGES = new Set([
  "tire-siga",
  "shekla-tibs",
  "injera-firfir",
  "doro-wat",
  "shiro-tegabino",
  "fasting-pasta",
  "special-burger",
  "derek-tibs",
  "beef-burger",
  "chicken-pizza",
  "kitfo",
  "gored-gored",
  "beyaynetu",
  "timatim-fitfir",
  "chechebsa",
  "special-foul",
  "bozena-shiro",
  "margherita-pizza",
  "chicken-burrito",
  "club-sandwich",
  "french-fries",
  "beef-sambusa",
  "ethiopian-buna",
  "macchiato",
  "cafe-latte",
  "spiced-tea",
  "ginger-tea",
  "iced-tea",
  "pancakes-honey",
  "veggie-burger",
]);
const menuImg = (slug: string): string | null =>
  AVAILABLE_IMAGES.has(slug) ? `/images/menu/${slug}.jpg` : null;

const BURGER_ADDONS: AddonSeed[] = [
  { name: "Extra Cheese", price: 50 },
  { name: "Extra Egg", price: 40 },
  { name: "Extra Beef Patty", price: 150 },
  { name: "Side French Fries", price: 120 },
];

const PIZZA_ADDONS: AddonSeed[] = [
  { name: "Extra Cheese", price: 80 },
  { name: "Jalapeño & Green Chili", price: 40 },
  { name: "Extra Beef Topping", price: 120 },
];

const categoriesData = [
  {
    name: "Traditional Meat (Tibs & Kitfo)",
    description:
      "Authentic Ethiopian meat dishes prepared with niter kibbeh, rosemary, and traditional spices",
    sortOrder: 1,
  },
  {
    name: "Fasting & Veggie (Tsom)",
    description:
      "Traditional Ethiopian vegan and fasting-friendly stews, shiro, and beyaynetu combos",
    sortOrder: 2,
  },
  {
    name: "Burgers",
    description:
      "Single, double, special, chicken, and fasting burgers served fresh",
    sortOrder: 3,
  },
  {
    name: "Pizza",
    description:
      "Fresh oven-baked special, beef, chicken, tuna, and vegetable pizzas",
    sortOrder: 4,
  },
  {
    name: "Sandwiches, Shawarma & Wraps",
    description:
      "Chicken and beef shawarma, loaded burritos, toasted sandwiches, sambusas, and chips",
    sortOrder: 5,
  },
  {
    name: "Breakfast",
    description:
      "Classic Ethiopian morning favorites including chechebsa, special foul, and enkulal firfir",
    sortOrder: 6,
  },
  {
    name: "Hot Drinks",
    description:
      "Fresh Ethiopian buna, macchiato, latte, spiced tea, ginger tea, and hot chocolate",
    sortOrder: 7,
  },
  {
    name: "Soft Drinks & Cold Drinks",
    description:
      "Chilled non-alcoholic sodas, Ambo mineral water, bottled water, and fresh layered juices",
    sortOrder: 8,
  },
];

const menuItems: MenuItemSeed[] = [
  // 1. Traditional Meat (Tibs & Kitfo)
  {
    category: "Traditional Meat (Tibs & Kitfo)",
    name: "Special Derek Tibs",
    description:
      "Crispy sautéed beef cubes tossed with onions, rosemary, jalapeño, and niter kibbeh, served with fresh injera.",
    price: 550,
    preparationTime: 20,
    image: menuImg("derek-tibs"),
    isSpicy: true,
    isVegetarian: false,
    variants: [
      { name: "Normal Plate", price: 550 },
      { name: "Half Kg", price: 850 },
      { name: "Full Kg", price: 1650 },
    ],
  },
  {
    category: "Traditional Meat (Tibs & Kitfo)",
    name: "Shekla Tibs",
    description:
      "Sizzling prime beef strips served hot in a traditional clay dish with awaze and injera.",
    price: 620,
    preparationTime: 22,
    image: menuImg("shekla-tibs"),
    isSpicy: true,
    isVegetarian: false,
    variants: [
      { name: "Normal Plate", price: 620 },
      { name: "Half Kg", price: 950 },
      { name: "Full Kg", price: 1850 },
    ],
  },
  {
    category: "Traditional Meat (Tibs & Kitfo)",
    name: "Awaze Tibs",
    description:
      "Tender beef sautéed in rich spiced awaze chili paste, garlic, onions, and rosemary.",
    price: 540,
    preparationTime: 20,
    image: menuImg("awaze-tibs"),
    isSpicy: true,
    isVegetarian: false,
  },
  {
    category: "Traditional Meat (Tibs & Kitfo)",
    name: "Zilzil Tibs",
    description:
      "Long strips of grilled lean beef seasoned with black pepper, rosemary, and green chili.",
    price: 580,
    preparationTime: 22,
    image: menuImg("zilzil-tibs"),
    isSpicy: true,
    isVegetarian: false,
  },
  {
    category: "Traditional Meat (Tibs & Kitfo)",
    name: "Kitfo Special",
    description:
      "Hand-minced lean beef tossed in mitmita and herb-infused niter kibbeh, served with ayib and gomen.",
    price: 680,
    preparationTime: 15,
    image: menuImg("kitfo"),
    isSpicy: true,
    isVegetarian: false,
    variants: [
      { name: "Raw (Tire)", price: 680 },
      { name: "Medium Rare (Leb Leb)", price: 680 },
      { name: "Well Done (Yebesele)", price: 680 },
    ],
  },
  {
    category: "Traditional Meat (Tibs & Kitfo)",
    name: "Gored Gored",
    description:
      "Warm cubed raw prime beef glazed in spiced clarified butter and fiery mitmita.",
    price: 650,
    preparationTime: 12,
    image: menuImg("gored-gored"),
    isSpicy: true,
    isVegetarian: false,
  },
  {
    category: "Traditional Meat (Tibs & Kitfo)",
    name: "Tire Siga",
    description:
      "Freshly cut lean beef served with senafich mustard and spicy awaze dipping sauce.",
    price: 750,
    preparationTime: 10,
    image: menuImg("tire-siga"),
    isSpicy: true,
    isVegetarian: false,
  },
  {
    category: "Traditional Meat (Tibs & Kitfo)",
    name: "Doro Wat",
    description:
      "Slow-simmered traditional spicy chicken stew with berbere, hard-boiled egg, and injera.",
    price: 650,
    preparationTime: 25,
    image: menuImg("doro-wat"),
    isSpicy: true,
    isVegetarian: false,
  },
  {
    category: "Traditional Meat (Tibs & Kitfo)",
    name: "Dulet",
    description:
      "Traditional Ethiopian mix of finely chopped beef, liver, and tripe sautéed with mitmita and butter.",
    price: 480,
    preparationTime: 18,
    image: menuImg("dulet"),
    isSpicy: true,
    isVegetarian: false,
  },
  {
    category: "Traditional Meat (Tibs & Kitfo)",
    name: "Bozena Shiro",
    description:
      "Rich clay-pot shiro stew slow-cooked with tender diced beef cubes and niter kibbeh.",
    price: 380,
    preparationTime: 18,
    image: menuImg("bozena-shiro"),
    isSpicy: true,
    isVegetarian: false,
  },

  // 2. Fasting & Veggie (Tsom)
  {
    category: "Fasting & Veggie (Tsom)",
    name: "Shiro Tegabino",
    description:
      "Thick roasted chickpea flour stew simmered with garlic and onions, served bubbling hot in a clay pot.",
    price: 250,
    preparationTime: 15,
    image: menuImg("shiro-tegabino"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Fasting & Veggie (Tsom)",
    name: "Beyaynetu (Veggie Combo)",
    description:
      "Colorful fasting platter featuring misir wat, kik alicha, gomen, beetroot, cabbage, and shiro over injera.",
    price: 320,
    preparationTime: 15,
    image: menuImg("beyaynetu"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Fasting & Veggie (Tsom)",
    name: "Misir Wat",
    description:
      "Hearty spiced red lentil stew slow-cooked with berbere, onions, and garlic.",
    price: 240,
    preparationTime: 15,
    image: menuImg("misir-wat"),
    isSpicy: true,
    isVegetarian: true,
  },
  {
    category: "Fasting & Veggie (Tsom)",
    name: "Kik Alicha",
    description:
      "Mild turmeric-infused yellow split pea stew simmered gently with ginger and garlic.",
    price: 220,
    preparationTime: 15,
    image: menuImg("kik-alicha"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Fasting & Veggie (Tsom)",
    name: "Gomen (Fasting)",
    description:
      "Freshly sautéed collard greens cooked with garlic, ginger, onions, and green chili.",
    price: 220,
    preparationTime: 12,
    image: menuImg("gomen"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Fasting & Veggie (Tsom)",
    name: "Timatim Fitfir",
    description:
      "Chilled pieces of injera tossed with fresh diced tomatoes, red onions, green chili, oil, and lime.",
    price: 230,
    preparationTime: 10,
    image: menuImg("timatim-fitfir"),
    isSpicy: true,
    isVegetarian: true,
  },
  {
    category: "Fasting & Veggie (Tsom)",
    name: "Injera Firfir (Fasting)",
    description:
      "Injera soaked in warm berbere tomato sauce with caramelized onions and green peppers.",
    price: 230,
    preparationTime: 12,
    image: menuImg("injera-firfir"),
    isSpicy: true,
    isVegetarian: true,
  },
  {
    category: "Fasting & Veggie (Tsom)",
    name: "Fasting Pasta (Tomato Sauce)",
    description:
      "Al dente pasta tossed in spiced fresh tomato, garlic, and basil sauce.",
    price: 260,
    preparationTime: 15,
    image: menuImg("fasting-pasta"),
    isSpicy: false,
    isVegetarian: true,
  },

  // 3. Burgers
  {
    category: "Burgers",
    name: "Classic Beef Burger",
    description:
      "Juicy seasoned beef patty with lettuce, tomato, onions, pickles, and house sauce on a toasted bun with chips.",
    price: 350,
    preparationTime: 15,
    image: menuImg("beef-burger"),
    isSpicy: false,
    isVegetarian: false,
    variants: [
      { name: "Single", price: 350 },
      { name: "Double", price: 470 },
    ],
    addons: BURGER_ADDONS,
  },
  {
    category: "Burgers",
    name: "Cheeseburger",
    description:
      "Grilled beef patty topped with melted cheddar cheese, crisp lettuce, tomatoes, and pickles with chips.",
    price: 390,
    preparationTime: 15,
    image: menuImg("cheeseburger"),
    isSpicy: false,
    isVegetarian: false,
    variants: [
      { name: "Single", price: 390 },
      { name: "Double", price: 510 },
    ],
    addons: BURGER_ADDONS,
  },
  {
    category: "Burgers",
    name: "Double Burger",
    description:
      "Two juicy beef patties stacked with melted cheese, fresh veggies, and house burger sauce served with chips.",
    price: 480,
    preparationTime: 16,
    image: menuImg("double-burger"),
    isSpicy: false,
    isVegetarian: false,
    addons: BURGER_ADDONS,
  },
  {
    category: "Burgers",
    name: "Special Burger",
    description:
      "House favorite beef patty loaded with fried egg, melted cheese, caramelized onions, and special sauce.",
    price: 460,
    preparationTime: 16,
    image: menuImg("special-burger"),
    isSpicy: false,
    isVegetarian: false,
    variants: [
      { name: "Single", price: 460 },
      { name: "Double", price: 580 },
    ],
    addons: BURGER_ADDONS,
  },
  {
    category: "Burgers",
    name: "Chicken Burger",
    description:
      "Tender marinated grilled chicken breast with fresh lettuce, tomato, and garlic mayo on a soft bun.",
    price: 380,
    preparationTime: 15,
    image: menuImg("chicken-burger"),
    isSpicy: false,
    isVegetarian: false,
    addons: BURGER_ADDONS,
  },
  {
    category: "Burgers",
    name: "Crispy Chicken Burger",
    description:
      "Golden crispy chicken fillet with lettuce, cheese, and mildly spiced sauce served with chips.",
    price: 420,
    preparationTime: 16,
    image: menuImg("crispy-chicken-burger"),
    isSpicy: true,
    isVegetarian: false,
    addons: BURGER_ADDONS,
  },
  {
    category: "Burgers",
    name: "Fasting / Veggie Burger",
    description:
      "Savory plant-based chickpea and veggie patty with fresh lettuce, tomatoes, avocado, and fasting sauce.",
    price: 300,
    preparationTime: 14,
    image: menuImg("veggie-burger"),
    isSpicy: false,
    isVegetarian: true,
  },

  // 4. Pizza
  {
    category: "Pizza",
    name: "Special Pizza",
    description:
      "House loaded pizza with seasoned beef, chicken, black olives, peppers, onions, tomato sauce, and mozzarella.",
    price: 600,
    preparationTime: 20,
    image: menuImg("special-pizza"),
    isSpicy: false,
    isVegetarian: false,
    variants: [
      { name: "Medium", price: 600 },
      { name: "Large", price: 780 },
    ],
    addons: PIZZA_ADDONS,
  },
  {
    category: "Pizza",
    name: "Beef Pizza",
    description:
      "Savory minced beef, roasted onions, green peppers, herbs, and melted mozzarella on crisp dough.",
    price: 540,
    preparationTime: 18,
    image: menuImg("beef-pizza"),
    isSpicy: false,
    isVegetarian: false,
    variants: [
      { name: "Medium", price: 540 },
      { name: "Large", price: 710 },
    ],
    addons: PIZZA_ADDONS,
  },
  {
    category: "Pizza",
    name: "Chicken Pizza",
    description:
      "Marinated grilled chicken pieces, sweet peppers, onions, tomato sauce, and mozzarella cheese.",
    price: 540,
    preparationTime: 18,
    image: menuImg("chicken-pizza"),
    isSpicy: false,
    isVegetarian: false,
    variants: [
      { name: "Medium", price: 540 },
      { name: "Large", price: 710 },
    ],
    addons: PIZZA_ADDONS,
  },
  {
    category: "Pizza",
    name: "Tuna Pizza",
    description:
      "Flaked tuna with red onions, green chili, black olives, and rich spiced tomato sauce (fasting-friendly without cheese option).",
    price: 560,
    preparationTime: 18,
    image: menuImg("tuna-pizza"),
    isSpicy: false,
    isVegetarian: false,
    variants: [
      { name: "Medium", price: 560 },
      { name: "Large", price: 740 },
    ],
    addons: PIZZA_ADDONS,
  },
  {
    category: "Pizza",
    name: "Margherita Pizza",
    description:
      "Classic tomato sauce base topped with generous mozzarella cheese and fresh basil leaves.",
    price: 460,
    preparationTime: 16,
    image: menuImg("margherita-pizza"),
    isSpicy: false,
    isVegetarian: true,
    variants: [
      { name: "Medium", price: 460 },
      { name: "Large", price: 620 },
    ],
    addons: PIZZA_ADDONS,
  },
  {
    category: "Pizza",
    name: "Vegetable Pizza",
    description:
      "Fresh bell peppers, tomatoes, mushrooms, black olives, and onions on crisp stone-baked dough.",
    price: 480,
    preparationTime: 16,
    image: menuImg("vegetable-pizza"),
    isSpicy: false,
    isVegetarian: true,
    variants: [
      { name: "Medium", price: 480 },
      { name: "Large", price: 640 },
    ],
    addons: PIZZA_ADDONS,
  },

  // 5. Sandwiches, Shawarma & Wraps
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Chicken Shawarma",
    description:
      "Marinated roasted chicken wrapped with garlic sauce, pickles, tomatoes, and lettuce.",
    price: 360,
    preparationTime: 14,
    image: menuImg("chicken-shawarma"),
    isSpicy: false,
    isVegetarian: false,
    variants: [
      { name: "Wrap", price: 360 },
      { name: "Plate with Chips", price: 480 },
    ],
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Beef Shawarma",
    description:
      "Spiced tender beef slices wrapped with tahini garlic sauce, onions, tomatoes, and pickles.",
    price: 380,
    preparationTime: 14,
    image: menuImg("beef-shawarma"),
    isSpicy: false,
    isVegetarian: false,
    variants: [
      { name: "Wrap", price: 380 },
      { name: "Plate with Chips", price: 510 },
    ],
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Special Mixed Shawarma",
    description:
      "Loaded beef and chicken shawarma with melted cheese, crispy fries, and house garlic sauce.",
    price: 440,
    preparationTime: 15,
    image: menuImg("special-shawarma"),
    isSpicy: false,
    isVegetarian: false,
    variants: [
      { name: "Wrap", price: 440 },
      { name: "Plate with Chips", price: 560 },
    ],
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Chicken Burrito",
    description:
      "Warm tortilla stuffed with seasoned chicken, rice, peppers, onions, fresh salsa, and cheese.",
    price: 400,
    preparationTime: 15,
    image: menuImg("chicken-burrito"),
    isSpicy: false,
    isVegetarian: false,
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Beef Burrito",
    description:
      "Spiced minced beef rolled in a toasted tortilla with seasoned rice, beans, salsa, and melted cheese.",
    price: 420,
    preparationTime: 15,
    image: menuImg("beef-burrito"),
    isSpicy: false,
    isVegetarian: false,
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Special Burrito",
    description:
      "Generous mixed beef and chicken burrito loaded with melted cheese, crispy chips, and house sauce.",
    price: 480,
    preparationTime: 16,
    image: menuImg("special-burrito"),
    isSpicy: true,
    isVegetarian: false,
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Fasting / Veggie Burrito",
    description:
      "Toasted tortilla wrapped with seasoned beans, rice, sautéed vegetables, and fresh avocado.",
    price: 320,
    preparationTime: 14,
    image: menuImg("veggie-burrito"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Club Sandwich",
    description:
      "Triple-decker toasted sandwich layered with grilled chicken, fried egg, cheese, lettuce, tomato, and chips.",
    price: 390,
    preparationTime: 15,
    image: menuImg("club-sandwich"),
    isSpicy: false,
    isVegetarian: false,
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Chicken Sandwich",
    description:
      "Toasted bread filled with seasoned grilled chicken breast, crisp lettuce, tomato, and mayo.",
    price: 320,
    preparationTime: 12,
    image: menuImg("chicken-sandwich"),
    isSpicy: false,
    isVegetarian: false,
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Beef / Steak Sandwich",
    description:
      "Sliced tender seared beef with sautéed onions, green peppers, tomatoes, and toasted bread.",
    price: 350,
    preparationTime: 14,
    image: menuImg("beef-sandwich"),
    isSpicy: false,
    isVegetarian: false,
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Tuna Sandwich",
    description:
      "Flaked tuna tossed with diced onions, green chili, lemon juice, lettuce, and tomato on toasted bread.",
    price: 340,
    preparationTime: 10,
    image: menuImg("tuna-sandwich"),
    isSpicy: false,
    isVegetarian: false,
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Egg Sandwich",
    description:
      "Warm scrambled egg seasoned with onions, green chili, and tomatoes inside fresh toasted bread.",
    price: 220,
    preparationTime: 10,
    image: menuImg("egg-sandwich"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "French Fries (Chips)",
    description:
      "Golden crispy potato fries lightly salted and served with ketchup and spiced chili dip.",
    price: 180,
    preparationTime: 10,
    image: menuImg("french-fries"),
    isSpicy: false,
    isVegetarian: true,
    variants: [
      { name: "Regular", price: 180 },
      { name: "Large", price: 250 },
    ],
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Beef Sambusa (4 pcs)",
    description:
      "Crispy golden pastry triangles stuffed with spiced minced beef, onions, and green chili.",
    price: 180,
    preparationTime: 10,
    image: menuImg("beef-sambusa"),
    isSpicy: false,
    isVegetarian: false,
  },
  {
    category: "Sandwiches, Shawarma & Wraps",
    name: "Lentil Sambusa (4 pcs)",
    description:
      "Crispy fasting sambusas filled with seasoned brown lentils, garlic, and herbs.",
    price: 150,
    preparationTime: 10,
    image: menuImg("lentil-sambusa"),
    isSpicy: false,
    isVegetarian: true,
  },

  // 6. Breakfast
  {
    category: "Breakfast",
    name: "Chechebsa",
    description:
      "Warm torn Ethiopian flatbread sautéed with berbere and clarified butter or oil (fasting option available).",
    price: 260,
    preparationTime: 12,
    image: menuImg("chechebsa"),
    isSpicy: true,
    isVegetarian: true,
    variants: [
      { name: "Plain", price: 260 },
      { name: "With Honey", price: 320 },
    ],
  },
  {
    category: "Breakfast",
    name: "Special Foul",
    description:
      "Warm spiced fava beans topped with fresh tomatoes, red onions, green chili, oil, and egg served with bread.",
    price: 240,
    preparationTime: 12,
    image: menuImg("special-foul"),
    isSpicy: true,
    isVegetarian: true,
  },
  {
    category: "Breakfast",
    name: "Enkulal Firfir",
    description:
      "Scrambled eggs cooked with diced tomatoes, onions, jalapeño, and kibbeh served with warm bread or injera.",
    price: 260,
    preparationTime: 12,
    image: menuImg("enkulal-firfir"),
    isSpicy: true,
    isVegetarian: true,
  },
  {
    category: "Breakfast",
    name: "Kinche",
    description:
      "Traditional cracked wheat porridge lightly seasoned with clarified butter or spiced olive oil.",
    price: 200,
    preparationTime: 12,
    image: menuImg("kinche"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Breakfast",
    name: "Egg & Cheese Omelette",
    description:
      "Fluffy three-egg omelette filled with melted cheese, bell peppers, and onions, served with toast.",
    price: 290,
    preparationTime: 12,
    image: menuImg("omelette"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Breakfast",
    name: "Pancakes with Honey",
    description:
      "Warm golden stack of soft pancakes drizzled with pure Ethiopian honey.",
    price: 250,
    preparationTime: 12,
    image: menuImg("pancakes-honey"),
    isSpicy: false,
    isVegetarian: true,
  },

  // 7. Hot Drinks
  {
    category: "Hot Drinks",
    name: "Traditional Buna (Ethiopian Coffee)",
    description:
      "Freshly roasted Ethiopian highland coffee brewed in a traditional clay jebena.",
    price: 60,
    preparationTime: 10,
    image: menuImg("ethiopian-buna"),
    isSpicy: false,
    isVegetarian: true,
    variants: [
      { name: "Single Cup", price: 60 },
      { name: "Small Jebena Pot", price: 180 },
    ],
  },
  {
    category: "Hot Drinks",
    name: "Macchiato (Mekiato)",
    description:
      "Classic Ethiopian-style espresso layered with velvety steamed milk foam.",
    price: 80,
    preparationTime: 5,
    image: menuImg("macchiato"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Hot Drinks",
    name: "Special Macchiato",
    description:
      "Rich double-shot layered macchiato with extra creamy steamed milk foam.",
    price: 100,
    preparationTime: 6,
    image: menuImg("special-macchiato"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Hot Drinks",
    name: "Café Latte / Cappuccino",
    description: "Smooth espresso balanced with steamed milk and silky foam.",
    price: 120,
    preparationTime: 6,
    image: menuImg("cafe-latte"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Hot Drinks",
    name: "Tea (Shay)",
    description: "Classic freshly steeped Ethiopian black tea.",
    price: 50,
    preparationTime: 4,
    image: menuImg("black-tea"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Hot Drinks",
    name: "Spiced Tea (Kishir / Cinnamon)",
    description:
      "Aromatic Ethiopian tea brewed with warm cinnamon sticks, cloves, and cardamom.",
    price: 65,
    preparationTime: 5,
    image: menuImg("spiced-tea"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Hot Drinks",
    name: "Ginger Tea (Zinjibil)",
    description: "Soothing hot tea steeped with fresh grated ginger root.",
    price: 65,
    preparationTime: 5,
    image: menuImg("ginger-tea"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Hot Drinks",
    name: "Hot Milk (Wetet)",
    description: "Warm fresh milk served hot.",
    price: 80,
    preparationTime: 5,
    image: menuImg("hot-milk"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Hot Drinks",
    name: "Hot Chocolate",
    description: "Creamy rich hot cocoa drink topped with light milk foam.",
    price: 120,
    preparationTime: 6,
    image: menuImg("hot-chocolate"),
    isSpicy: false,
    isVegetarian: true,
  },

  // 8. Soft Drinks & Cold Drinks (Non-Alcoholic Only)
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Coca-Cola",
    description: "Chilled classic Coca-Cola bottle.",
    price: 70,
    preparationTime: 2,
    image: menuImg("coca-cola"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Sprite",
    description: "Chilled crisp lemon-lime Sprite bottle.",
    price: 70,
    preparationTime: 2,
    image: menuImg("sprite"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Fanta (Orange)",
    description: "Chilled sparkling orange Fanta bottle.",
    price: 70,
    preparationTime: 2,
    image: menuImg("fanta"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Mirinda",
    description: "Chilled sweet orange Mirinda bottle.",
    price: 70,
    preparationTime: 2,
    image: menuImg("mirinda"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Pepsi",
    description: "Chilled refreshing Pepsi bottle.",
    price: 70,
    preparationTime: 2,
    image: menuImg("pepsi"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Ambo Sparkling Water",
    description: "Naturally carbonated Ethiopian mineral water (0.5L).",
    price: 70,
    preparationTime: 2,
    image: menuImg("ambo-water"),
    isSpicy: false,
    isVegetarian: true,
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Bottled Water",
    description: "Pure chilled still mineral water.",
    price: 45,
    preparationTime: 2,
    image: menuImg("bottled-water"),
    isSpicy: false,
    isVegetarian: true,
    variants: [
      { name: "0.5L", price: 45 },
      { name: "1L", price: 70 },
    ],
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Fresh Spris (Layered Juice)",
    description:
      "Thick fresh layers of ripe avocado and sweet mango juice served with fresh lime.",
    price: 200,
    preparationTime: 8,
    image: menuImg("spris-juice"),
    isSpicy: false,
    isVegetarian: true,
    variants: [
      { name: "Regular", price: 200 },
      { name: "Large", price: 260 },
    ],
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Fresh Mango Juice",
    description: "Freshly blended sweet tropical mango juice.",
    price: 180,
    preparationTime: 6,
    image: menuImg("mango-juice"),
    isSpicy: false,
    isVegetarian: true,
    variants: [
      { name: "Regular", price: 180 },
      { name: "Large", price: 240 },
    ],
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Fresh Avocado Juice",
    description:
      "Rich creamy freshly blended Ethiopian avocado juice with a touch of lime.",
    price: 180,
    preparationTime: 6,
    image: menuImg("avocado-juice"),
    isSpicy: false,
    isVegetarian: true,
    variants: [
      { name: "Regular", price: 180 },
      { name: "Large", price: 240 },
    ],
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Fresh Papaya Juice",
    description: "Smooth freshly blended sweet papaya juice.",
    price: 170,
    preparationTime: 6,
    image: menuImg("papaya-juice"),
    isSpicy: false,
    isVegetarian: true,
    variants: [
      { name: "Regular", price: 170 },
      { name: "Large", price: 230 },
    ],
  },
  {
    category: "Soft Drinks & Cold Drinks",
    name: "Iced Tea",
    description:
      "Chilled house-brewed sweet black tea served over ice with lemon.",
    price: 130,
    preparationTime: 5,
    image: menuImg("iced-tea"),
    isSpicy: false,
    isVegetarian: true,
  },
];

async function upsertVariantsAndAddons(
  menuItemId: string,
  variants: VariantSeed[] = [],
  addons: AddonSeed[] = [],
) {
  for (const variant of variants) {
    const existing = await prisma.menuVariant.findFirst({
      where: { menuItemId, name: variant.name },
    });
    if (!existing) {
      await prisma.menuVariant.create({
        data: {
          menuItemId,
          name: variant.name,
          price: variant.price,
          isActive: true,
        },
      });
    } else if (existing.price !== variant.price || !existing.isActive) {
      await prisma.menuVariant.update({
        where: { id: existing.id },
        data: { price: variant.price, isActive: true },
      });
    }
  }

  for (const addon of addons) {
    const existing = await prisma.menuAddon.findFirst({
      where: { menuItemId, name: addon.name },
    });
    if (!existing) {
      await prisma.menuAddon.create({
        data: {
          menuItemId,
          name: addon.name,
          price: addon.price,
          isActive: true,
        },
      });
    } else if (existing.price !== addon.price || !existing.isActive) {
      await prisma.menuAddon.update({
        where: { id: existing.id },
        data: { price: addon.price, isActive: true },
      });
    }
  }
}

async function cleanupLegacyMenu(
  restaurantId: string,
  validCategoryNames: Set<string>,
  validItemKeys: Set<string>,
) {
  console.log(
    "\nCleaning up legacy categories and items safely (preserving orders & recipes)...",
  );

  const allCategories = await prisma.menuCategory.findMany({
    where: { restaurantId },
    include: {
      menuItems: {
        include: {
          _count: {
            select: { orderItems: true, recipeItems: true },
          },
        },
      },
    },
  });

  let deletedItems = 0;
  let hiddenItems = 0;
  let deletedCategories = 0;
  let hiddenCategories = 0;

  for (const cat of allCategories) {
    let remainingItems = 0;

    for (const item of cat.menuItems) {
      const key = `${cat.name}::${item.name}`;
      const isValid =
        validCategoryNames.has(cat.name) && validItemKeys.has(key);
      if (isValid) {
        remainingItems++;
        continue;
      }

      const hasReferences =
        item._count.orderItems > 0 || item._count.recipeItems > 0;
      if (hasReferences) {
        if (item.isAvailable) {
          await prisma.menuItem.update({
            where: { id: item.id },
            data: { isAvailable: false },
          });
          hiddenItems++;
          console.log(`Hidden referenced legacy dish: ${item.name}`);
        }
        remainingItems++;
      } else {
        await prisma.menuItem.delete({ where: { id: item.id } });
        deletedItems++;
        console.log(`Deleted unused legacy dish: ${item.name}`);
      }
    }

    if (!validCategoryNames.has(cat.name)) {
      if (remainingItems === 0) {
        await prisma.menuCategory.delete({ where: { id: cat.id } });
        deletedCategories++;
        console.log(`Deleted unused legacy category: ${cat.name}`);
      } else if (cat.isActive) {
        await prisma.menuCategory.update({
          where: { id: cat.id },
          data: { isActive: false },
        });
        hiddenCategories++;
        console.log(`Deactivated referenced legacy category: ${cat.name}`);
      }
    }
  }

  console.log(
    `Cleanup summary: deleted ${deletedItems} items & ${deletedCategories} categories; hidden ${hiddenItems} referenced items & ${hiddenCategories} referenced categories.`,
  );
}

async function main() {
  console.log("Starting Ethiopian Menu and Tables Seeding...");

  // 1. Find the Restaurant & Branch (falls back to first restaurant if renamed)
  const restaurant =
    (await prisma.restaurant.findFirst({
      where: { name: "Demo Restaurant" },
    })) || (await prisma.restaurant.findFirst());
  if (!restaurant) {
    throw new Error(
      "Restaurant not found! Please run the main seed script first.",
    );
  }

  const branch = await prisma.branch.findFirst({
    where: { restaurantId: restaurant.id },
  });
  if (!branch) {
    throw new Error("Branch not found!");
  }

  console.log(`Using Restaurant: ${restaurant.name} (${restaurant.id})`);
  console.log(`Using Branch: ${branch.name} (${branch.id})`);

  // 2. Ensure Tables T1 to T10 exist (never modifies existing tables)
  console.log("\nChecking Dining Tables...");
  const tablesData = [
    { number: "T1", capacity: 2 },
    { number: "T2", capacity: 2 },
    { number: "T3", capacity: 4 },
    { number: "T4", capacity: 4 },
    { number: "T5", capacity: 4 },
    { number: "T6", capacity: 6 },
    { number: "T7", capacity: 6 },
    { number: "T8", capacity: 8 },
    { number: "T9", capacity: 4 },
    { number: "T10", capacity: 4 },
  ];

  for (const t of tablesData) {
    const existing = await prisma.table.findFirst({
      where: { branchId: branch.id, number: t.number },
    });
    if (!existing) {
      await prisma.table.create({
        data: {
          number: t.number,
          capacity: t.capacity,
          branchId: branch.id,
          status: "AVAILABLE",
          qrCodeData: `TBL-${branch.code}-${t.number}`,
        },
      });
      console.log(`Created Table ${t.number} (Cap: ${t.capacity})`);
    }
  }

  // 3. Upsert the 8 Ethiopian Restaurant Categories
  console.log("\nUpserting Menu Categories...");
  const categoryMap = new Map<string, string>();
  const validCategoryNames = new Set(categoriesData.map((c) => c.name));

  for (const cat of categoriesData) {
    let existing = await prisma.menuCategory.findFirst({
      where: { restaurantId: restaurant.id, name: cat.name },
    });
    if (!existing) {
      existing = await prisma.menuCategory.create({
        data: {
          name: cat.name,
          description: cat.description,
          sortOrder: cat.sortOrder,
          restaurantId: restaurant.id,
          isActive: true,
        },
      });
      console.log(`Created Category: ${cat.name}`);
    } else {
      existing = await prisma.menuCategory.update({
        where: { id: existing.id },
        data: {
          description: cat.description,
          sortOrder: cat.sortOrder,
          isActive: true,
        },
      });
      console.log(`Updated Category: ${cat.name}`);
    }
    categoryMap.set(cat.name, existing.id);
  }

  // 4. Upsert Menu Items, Variants & Add-ons
  console.log("\nUpserting Menu Items...");
  const validItemKeys = new Set(
    menuItems.map((i) => `${i.category}::${i.name}`),
  );

  let displayOrder = 1;
  for (const item of menuItems) {
    const categoryId = categoryMap.get(item.category);
    if (!categoryId) continue;

    let menuItem = await prisma.menuItem.findFirst({
      where: { categoryId, name: item.name },
    });

    if (!menuItem) {
      menuItem = await prisma.menuItem.create({
        data: {
          name: item.name,
          description: item.description,
          price: item.price,
          preparationTime: item.preparationTime,
          image: item.image,
          categoryId,
          isAvailable: true,
          isVegetarian: item.isVegetarian,
          isSpicy: item.isSpicy,
          displayOrder: displayOrder++,
        },
      });
      console.log(`Created Item: ${item.name} (${item.price} ETB)`);
    } else {
      menuItem = await prisma.menuItem.update({
        where: { id: menuItem.id },
        data: {
          description: item.description,
          price: item.price,
          preparationTime: item.preparationTime,
          image: item.image,
          isAvailable: true,
          isVegetarian: item.isVegetarian,
          isSpicy: item.isSpicy,
          displayOrder: displayOrder++,
        },
      });
      console.log(`Updated Item: ${item.name} (${item.price} ETB)`);
    }

    await upsertVariantsAndAddons(menuItem.id, item.variants, item.addons);
  }

  // 5. Safely remove or deactivate old Western categories/items
  await cleanupLegacyMenu(restaurant.id, validCategoryNames, validItemKeys);

  console.log(
    `\nEthiopian Menu Seeding Completed! (${categoriesData.length} categories, ${menuItems.length} items)`,
  );
}

main()
  .catch((e) => {
    console.error("Error seeding menu:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
