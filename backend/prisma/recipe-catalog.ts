export interface SupplierSpec {
  key: string;
  name: string;
  emailSlug: string;
  phone: string;
  city: string;
  address: string;
  contactPerson: string;
}

export interface IngredientSpec {
  code: string;
  name: string;
  category: string;
  unit: string;
  cost: number;
  minQuantity: number;
  maxQuantity: number;
  expiryDays: number;
  supplierKey: string;
}

export interface RecipeLine {
  code: string;
  qty: number;
  unit: string;
}

export const UNIT_FACTORS: Record<string, { family: string; factor: number }> = {
  mg: { family: 'mass', factor: 0.001 },
  g: { family: 'mass', factor: 1 },
  kg: { family: 'mass', factor: 1000 },
  ml: { family: 'volume', factor: 1 },
  l: { family: 'volume', factor: 1000 },
  pc: { family: 'count', factor: 1 },
  pcs: { family: 'count', factor: 1 },
  bottle: { family: 'count', factor: 1 },
  can: { family: 'count', factor: 1 },
  dozen: { family: 'count', factor: 12 },
};

export function convertUnit(qty: number, fromUnit: string, toUnit: string): number {
  const fromKey = fromUnit.trim().toLowerCase();
  const toKey = toUnit.trim().toLowerCase();
  if (fromKey === toKey) return qty;
  const from = UNIT_FACTORS[fromKey];
  const to = UNIT_FACTORS[toKey];
  if (!from || !to || from.family !== to.family) return qty;
  return Math.round(((qty * from.factor) / to.factor) * 10000) / 10000;
}

export const SUPPLIERS: SupplierSpec[] = [
  {
    key: 'agri',
    name: 'Addis Agri-Wholesale & Grain',
    emailSlug: 'agri',
    phone: '+251911200101',
    city: 'Addis Ababa',
    address: 'Merkato Grain Market',
    contactPerson: 'Mulugeta Tadesse',
  },
  {
    key: 'meat',
    name: 'Abyssinia Prime Butchery',
    emailSlug: 'butchery',
    phone: '+251911200102',
    city: 'Addis Ababa',
    address: 'Bole Rwanda',
    contactPerson: 'Dawit Bekele',
  },
  {
    key: 'dairy',
    name: 'Rift Valley Dairy & Produce',
    emailSlug: 'dairy',
    phone: '+251911200103',
    city: 'Bishoftu',
    address: 'Debre Zeit Road',
    contactPerson: 'Genet Alemu',
  },
  {
    key: 'bev',
    name: 'Addis Beverage & Coffee Co.',
    emailSlug: 'beverage',
    phone: '+251911200104',
    city: 'Addis Ababa',
    address: 'Kazanchis',
    contactPerson: 'Kassahun Worku',
  },
];

export const INGREDIENTS: IngredientSpec[] = [
  { code: 'TEFF', name: 'Teff Flour (White)', category: 'Grains', unit: 'kg', cost: 130, minQuantity: 8, maxQuantity: 80, expiryDays: 90, supplierKey: 'agri' },
  { code: 'FLOUR', name: 'Wheat Flour & Pizza Dough Base', category: 'Grains', unit: 'kg', cost: 85, minQuantity: 6, maxQuantity: 60, expiryDays: 60, supplierKey: 'agri' },
  { code: 'PASTA', name: 'Spaghetti / Dry Pasta', category: 'Grains', unit: 'kg', cost: 120, minQuantity: 3, maxQuantity: 25, expiryDays: 180, supplierKey: 'agri' },
  { code: 'KINCHE', name: 'Cracked Wheat (Kinche)', category: 'Grains', unit: 'kg', cost: 140, minQuantity: 2, maxQuantity: 20, expiryDays: 120, supplierKey: 'agri' },
  { code: 'LENTIL', name: 'Red Lentils (Misir)', category: 'Grains', unit: 'kg', cost: 190, minQuantity: 3, maxQuantity: 25, expiryDays: 180, supplierKey: 'agri' },
  { code: 'FAVA', name: 'Fava Beans (Foul)', category: 'Grains', unit: 'kg', cost: 150, minQuantity: 3, maxQuantity: 25, expiryDays: 180, supplierKey: 'agri' },
  { code: 'SHIRO', name: 'Shiro Chickpea Flour', category: 'Spices', unit: 'kg', cost: 180, minQuantity: 4, maxQuantity: 30, expiryDays: 120, supplierKey: 'agri' },
  { code: 'BERBERE', name: 'Berbere Spice Blend', category: 'Spices', unit: 'kg', cost: 280, minQuantity: 2, maxQuantity: 15, expiryDays: 150, supplierKey: 'agri' },
  { code: 'OIL', name: 'Sunflower Cooking Oil', category: 'Oils', unit: 'L', cost: 190, minQuantity: 4, maxQuantity: 40, expiryDays: 180, supplierKey: 'agri' },
  { code: 'BUN', name: 'Burger Buns & Wrap Flatbread', category: 'Bakery', unit: 'pcs', cost: 28, minQuantity: 20, maxQuantity: 150, expiryDays: 5, supplierKey: 'agri' },
  { code: 'BEEF-TIBS', name: 'Beef Ribeye (Tibs Cut)', category: 'Meat', unit: 'kg', cost: 520, minQuantity: 6, maxQuantity: 40, expiryDays: 4, supplierKey: 'meat' },
  { code: 'BEEF-KITFO', name: 'Lean Beef Top-Round (Kitfo & Tire Siga)', category: 'Meat', unit: 'kg', cost: 580, minQuantity: 4, maxQuantity: 30, expiryDays: 3, supplierKey: 'meat' },
  { code: 'BEEF-PATTY', name: 'Ground Beef (Burger & Sambusa)', category: 'Meat', unit: 'kg', cost: 480, minQuantity: 4, maxQuantity: 30, expiryDays: 4, supplierKey: 'meat' },
  { code: 'TRIPE', name: 'Beef Tripe & Liver (Dulet Mix)', category: 'Meat', unit: 'kg', cost: 340, minQuantity: 3, maxQuantity: 20, expiryDays: 3, supplierKey: 'meat' },
  { code: 'CHICKEN', name: 'Fresh Chicken Breast & Quarters', category: 'Meat', unit: 'kg', cost: 440, minQuantity: 5, maxQuantity: 35, expiryDays: 5, supplierKey: 'meat' },
  { code: 'KIBBEH', name: 'Niter Kibbeh (Clarified Butter)', category: 'Dairy', unit: 'kg', cost: 650, minQuantity: 3, maxQuantity: 15, expiryDays: 45, supplierKey: 'dairy' },
  { code: 'CHEESE', name: 'Mozzarella & Cheddar Cheese', category: 'Dairy', unit: 'kg', cost: 420, minQuantity: 3, maxQuantity: 20, expiryDays: 14, supplierKey: 'dairy' },
  { code: 'MILK', name: 'Fresh Whole Milk', category: 'Dairy', unit: 'L', cost: 85, minQuantity: 4, maxQuantity: 30, expiryDays: 5, supplierKey: 'dairy' },
  { code: 'EGGS', name: 'Farm Eggs', category: 'Dairy', unit: 'pcs', cost: 14, minQuantity: 24, maxQuantity: 180, expiryDays: 14, supplierKey: 'dairy' },
  { code: 'HONEY', name: 'Pure Ethiopian Honey', category: 'Dairy', unit: 'kg', cost: 480, minQuantity: 1.5, maxQuantity: 12, expiryDays: 365, supplierKey: 'dairy' },
  { code: 'ONION', name: 'Red Onions & Garlic', category: 'Produce', unit: 'kg', cost: 75, minQuantity: 5, maxQuantity: 40, expiryDays: 14, supplierKey: 'dairy' },
  { code: 'TOMATO', name: 'Fresh Tomatoes & Salad Greens', category: 'Produce', unit: 'kg', cost: 65, minQuantity: 4, maxQuantity: 35, expiryDays: 6, supplierKey: 'dairy' },
  { code: 'POTATO', name: 'Potatoes (Chips Grade)', category: 'Produce', unit: 'kg', cost: 55, minQuantity: 5, maxQuantity: 40, expiryDays: 20, supplierKey: 'dairy' },
  { code: 'FRUIT', name: 'Fresh Avocado & Mango', category: 'Produce', unit: 'kg', cost: 150, minQuantity: 4, maxQuantity: 30, expiryDays: 5, supplierKey: 'dairy' },
  { code: 'COFFEE', name: 'Sidama Washed Coffee Beans', category: 'Beverages', unit: 'kg', cost: 420, minQuantity: 2, maxQuantity: 15, expiryDays: 120, supplierKey: 'bev' },
  { code: 'TEA', name: 'Black Tea Leaves', category: 'Beverages', unit: 'kg', cost: 320, minQuantity: 1, maxQuantity: 10, expiryDays: 240, supplierKey: 'bev' },
  { code: 'COCA', name: 'Coca-Cola (300ml Bottle)', category: 'Beverages', unit: 'bottle', cost: 28, minQuantity: 24, maxQuantity: 240, expiryDays: 180, supplierKey: 'bev' },
  { code: 'SPRITE', name: 'Sprite (300ml Bottle)', category: 'Beverages', unit: 'bottle', cost: 28, minQuantity: 24, maxQuantity: 240, expiryDays: 180, supplierKey: 'bev' },
];

// Exact 39 live menu dishes mapped to real ingredients & portions
export const DISH_RECIPES: Record<string, RecipeLine[]> = {
  // Breakfast (5)
  Chechebsa: [
    { code: 'FLOUR', qty: 180, unit: 'g' },
    { code: 'KIBBEH', qty: 30, unit: 'g' },
    { code: 'BERBERE', qty: 15, unit: 'g' },
  ],
  'Enkulal Firfir': [
    { code: 'EGGS', qty: 3, unit: 'pcs' },
    { code: 'ONION', qty: 60, unit: 'g' },
    { code: 'TOMATO', qty: 70, unit: 'g' },
    { code: 'OIL', qty: 25, unit: 'ml' },
    { code: 'TEFF', qty: 150, unit: 'g' },
  ],
  Kinche: [
    { code: 'KINCHE', qty: 140, unit: 'g' },
    { code: 'KIBBEH', qty: 35, unit: 'g' },
  ],
  'Pancakes with Honey': [
    { code: 'FLOUR', qty: 150, unit: 'g' },
    { code: 'EGGS', qty: 1, unit: 'pcs' },
    { code: 'MILK', qty: 120, unit: 'ml' },
    { code: 'HONEY', qty: 45, unit: 'g' },
  ],
  'Special Foul': [
    { code: 'FAVA', qty: 160, unit: 'g' },
    { code: 'TOMATO', qty: 70, unit: 'g' },
    { code: 'ONION', qty: 50, unit: 'g' },
    { code: 'EGGS', qty: 1, unit: 'pcs' },
    { code: 'OIL', qty: 30, unit: 'ml' },
    { code: 'BUN', qty: 1, unit: 'pcs' },
  ],

  // Burgers (3)
  Cheeseburger: [
    { code: 'BEEF-PATTY', qty: 160, unit: 'g' },
    { code: 'BUN', qty: 1, unit: 'pcs' },
    { code: 'CHEESE', qty: 35, unit: 'g' },
    { code: 'TOMATO', qty: 50, unit: 'g' },
    { code: 'ONION', qty: 30, unit: 'g' },
  ],
  'Classic Beef Burger': [
    { code: 'BEEF-PATTY', qty: 160, unit: 'g' },
    { code: 'BUN', qty: 1, unit: 'pcs' },
    { code: 'TOMATO', qty: 60, unit: 'g' },
    { code: 'ONION', qty: 30, unit: 'g' },
  ],
  'Special Burger': [
    { code: 'BEEF-PATTY', qty: 200, unit: 'g' },
    { code: 'BUN', qty: 1, unit: 'pcs' },
    { code: 'CHEESE', qty: 40, unit: 'g' },
    { code: 'EGGS', qty: 1, unit: 'pcs' },
    { code: 'TOMATO', qty: 60, unit: 'g' },
  ],

  // Fasting & Veggie (Tsom) (5)
  'Beyaynetu (Veggie Combo)': [
    { code: 'SHIRO', qty: 90, unit: 'g' },
    { code: 'LENTIL', qty: 60, unit: 'g' },
    { code: 'BERBERE', qty: 20, unit: 'g' },
    { code: 'ONION', qty: 80, unit: 'g' },
    { code: 'TOMATO', qty: 70, unit: 'g' },
    { code: 'OIL', qty: 30, unit: 'ml' },
    { code: 'TEFF', qty: 220, unit: 'g' },
  ],
  'Fasting Pasta (Tomato Sauce)': [
    { code: 'PASTA', qty: 160, unit: 'g' },
    { code: 'TOMATO', qty: 120, unit: 'g' },
    { code: 'ONION', qty: 50, unit: 'g' },
    { code: 'OIL', qty: 25, unit: 'ml' },
  ],
  'Injera Firfir (Fasting)': [
    { code: 'TEFF', qty: 200, unit: 'g' },
    { code: 'BERBERE', qty: 25, unit: 'g' },
    { code: 'ONION', qty: 70, unit: 'g' },
    { code: 'TOMATO', qty: 60, unit: 'g' },
    { code: 'OIL', qty: 30, unit: 'ml' },
  ],
  'Misir Wat': [
    { code: 'LENTIL', qty: 130, unit: 'g' },
    { code: 'BERBERE', qty: 25, unit: 'g' },
    { code: 'ONION', qty: 70, unit: 'g' },
    { code: 'OIL', qty: 30, unit: 'ml' },
    { code: 'TEFF', qty: 180, unit: 'g' },
  ],
  'Shiro Tegabino': [
    { code: 'SHIRO', qty: 130, unit: 'g' },
    { code: 'OIL', qty: 30, unit: 'ml' },
    { code: 'ONION', qty: 60, unit: 'g' },
    { code: 'TEFF', qty: 180, unit: 'g' },
  ],

  // Hot Drinks (5)
  'Café Latte / Cappuccino': [
    { code: 'COFFEE', qty: 18, unit: 'g' },
    { code: 'MILK', qty: 180, unit: 'ml' },
  ],
  'Hot Milk (Wetet)': [{ code: 'MILK', qty: 250, unit: 'ml' }],
  'Macchiato (Mekiato)': [
    { code: 'COFFEE', qty: 16, unit: 'g' },
    { code: 'MILK', qty: 90, unit: 'ml' },
  ],
  'Tea (Shay)': [{ code: 'TEA', qty: 6, unit: 'g' }],
  'Traditional Buna (Ethiopian Coffee)': [{ code: 'COFFEE', qty: 18, unit: 'g' }],

  // Pizza (3)
  'Chicken Pizza': [
    { code: 'FLOUR', qty: 240, unit: 'g' },
    { code: 'CHEESE', qty: 140, unit: 'g' },
    { code: 'CHICKEN', qty: 160, unit: 'g' },
    { code: 'TOMATO', qty: 90, unit: 'g' },
  ],
  'Margherita Pizza': [
    { code: 'FLOUR', qty: 240, unit: 'g' },
    { code: 'CHEESE', qty: 150, unit: 'g' },
    { code: 'TOMATO', qty: 110, unit: 'g' },
    { code: 'OIL', qty: 15, unit: 'ml' },
  ],
  'Special Pizza': [
    { code: 'FLOUR', qty: 240, unit: 'g' },
    { code: 'CHEESE', qty: 140, unit: 'g' },
    { code: 'BEEF-PATTY', qty: 110, unit: 'g' },
    { code: 'CHICKEN', qty: 80, unit: 'g' },
    { code: 'TOMATO', qty: 100, unit: 'g' },
  ],

  // Sandwiches, Shawarma & Wraps (6)
  'Beef Sambusa (4 pcs)': [
    { code: 'FLOUR', qty: 90, unit: 'g' },
    { code: 'BEEF-PATTY', qty: 90, unit: 'g' },
    { code: 'ONION', qty: 30, unit: 'g' },
    { code: 'OIL', qty: 40, unit: 'ml' },
  ],
  'Chicken Burrito': [
    { code: 'CHICKEN', qty: 170, unit: 'g' },
    { code: 'BUN', qty: 1, unit: 'pcs' },
    { code: 'CHEESE', qty: 50, unit: 'g' },
    { code: 'TOMATO', qty: 60, unit: 'g' },
    { code: 'ONION', qty: 40, unit: 'g' },
  ],
  'Chicken Sandwich': [
    { code: 'CHICKEN', qty: 140, unit: 'g' },
    { code: 'BUN', qty: 1, unit: 'pcs' },
    { code: 'TOMATO', qty: 50, unit: 'g' },
    { code: 'ONION', qty: 30, unit: 'g' },
    { code: 'OIL', qty: 15, unit: 'ml' },
  ],
  'Chicken Shawarma': [
    { code: 'CHICKEN', qty: 180, unit: 'g' },
    { code: 'BUN', qty: 1, unit: 'pcs' },
    { code: 'TOMATO', qty: 60, unit: 'g' },
    { code: 'ONION', qty: 40, unit: 'g' },
  ],
  'Club Sandwich': [
    { code: 'CHICKEN', qty: 140, unit: 'g' },
    { code: 'EGGS', qty: 1, unit: 'pcs' },
    { code: 'CHEESE', qty: 35, unit: 'g' },
    { code: 'BUN', qty: 2, unit: 'pcs' },
    { code: 'TOMATO', qty: 60, unit: 'g' },
  ],
  'French Fries (Chips)': [
    { code: 'POTATO', qty: 280, unit: 'g' },
    { code: 'OIL', qty: 50, unit: 'ml' },
  ],

  // Soft Drinks & Cold Drinks (5)
  'Coca-Cola': [{ code: 'COCA', qty: 1, unit: 'bottle' }],
  'Fresh Avocado Juice': [{ code: 'FRUIT', qty: 280, unit: 'g' }],
  'Fresh Mango Juice': [{ code: 'FRUIT', qty: 260, unit: 'g' }],
  'Iced Tea': [
    { code: 'TEA', qty: 12, unit: 'g' },
    { code: 'FRUIT', qty: 40, unit: 'g' },
  ],
  Sprite: [{ code: 'SPRITE', qty: 1, unit: 'bottle' }],

  // Traditional Meat (Tibs & Kitfo) (7)
  'Bozena Shiro': [
    { code: 'SHIRO', qty: 110, unit: 'g' },
    { code: 'BEEF-TIBS', qty: 100, unit: 'g' },
    { code: 'KIBBEH', qty: 25, unit: 'g' },
    { code: 'ONION', qty: 60, unit: 'g' },
    { code: 'TEFF', qty: 180, unit: 'g' },
  ],
  'Doro Wat': [
    { code: 'CHICKEN', qty: 300, unit: 'g' },
    { code: 'EGGS', qty: 1, unit: 'pcs' },
    { code: 'BERBERE', qty: 30, unit: 'g' },
    { code: 'KIBBEH', qty: 35, unit: 'g' },
    { code: 'ONION', qty: 120, unit: 'g' },
    { code: 'TEFF', qty: 180, unit: 'g' },
  ],
  Dulet: [
    { code: 'TRIPE', qty: 300, unit: 'g' },
    { code: 'KIBBEH', qty: 40, unit: 'g' },
    { code: 'ONION', qty: 80, unit: 'g' },
    { code: 'TEFF', qty: 180, unit: 'g' },
  ],
  'Gored Gored': [
    { code: 'BEEF-KITFO', qty: 280, unit: 'g' },
    { code: 'KIBBEH', qty: 40, unit: 'g' },
    { code: 'BERBERE', qty: 15, unit: 'g' },
    { code: 'TEFF', qty: 180, unit: 'g' },
  ],
  'Kitfo Special': [
    { code: 'BEEF-KITFO', qty: 260, unit: 'g' },
    { code: 'KIBBEH', qty: 50, unit: 'g' },
    { code: 'CHEESE', qty: 60, unit: 'g' },
    { code: 'TEFF', qty: 180, unit: 'g' },
  ],
  'Shekla Tibs': [
    { code: 'BEEF-TIBS', qty: 280, unit: 'g' },
    { code: 'KIBBEH', qty: 30, unit: 'g' },
    { code: 'ONION', qty: 80, unit: 'g' },
    { code: 'TOMATO', qty: 50, unit: 'g' },
    { code: 'TEFF', qty: 180, unit: 'g' },
  ],
  'Tire Siga': [
    { code: 'BEEF-KITFO', qty: 320, unit: 'g' },
    { code: 'BERBERE', qty: 15, unit: 'g' },
    { code: 'TEFF', qty: 180, unit: 'g' },
  ],
};

export const LIVE_MENU_NAMES: string[] = Object.keys(DISH_RECIPES);
