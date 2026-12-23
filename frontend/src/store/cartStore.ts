import { create } from 'zustand';

interface MenuItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  image?: string;
  categoryId: string;
  isAvailable: boolean;
  preparationTime?: number;
}

interface MenuVariant {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

interface MenuAddon {
  id: string;
  name: string;
  price: number;
  isAvailable: boolean;
}

export interface CartAddon {
  addonId: string;
  addon: MenuAddon;
  quantity: number;
  price: number;
}

export interface CartItem {
  id: string;
  menuItemId: string;
  menuItem: MenuItem;
  quantity: number;
  unitPrice: number;
  variantId?: string;
  variant?: MenuVariant;
  addons: CartAddon[];
  specialInstructions?: string;
  subtotal: number;
}

export interface ChargeRates {
  taxRate: number;        // e.g. 2 (%)
  vatRate: number;        // e.g. 15 (%)
  serviceCharge: number;  // e.g. 10 (%) - DINE_IN only
}

interface CartStore {
  items: CartItem[];
  rates: ChargeRates;

  // Actions
  setRates: (rates: Partial<ChargeRates>) => void;
  addItem: (item: Omit<CartItem, 'id' | 'subtotal'>) => void;
  removeItem: (itemId: string) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  updateInstructions: (itemId: string, instructions: string) => void;
  clearCart: () => void;

  // Computed values
  getItemCount: () => number;
  getSubtotal: () => number;
  getTaxAndVat: () => number;
  getServiceCharge: (orderType?: string) => number;
  getTax: (taxRate?: number) => number;
  getTotal: (orderTypeOrTaxRate?: string | number, discount?: number) => number;
}

const generateCartItemId = (
  menuItemId: string,
  variantId?: string,
  addons?: CartAddon[]
): string => {
  const addonIds = addons?.map((a) => `${a.addonId}:${a.quantity}`).sort().join(',') || '';
  return `${menuItemId}:${variantId || 'none'}:${addonIds}`;
};

const calculateSubtotal = (
  unitPrice: number,
  quantity: number,
  addons: CartAddon[]
): number => {
  const addonsTotal = addons.reduce((sum, addon) => sum + addon.price * addon.quantity, 0);
  return (unitPrice + addonsTotal) * quantity;
};

export const useCartStore = create<CartStore>((set, get) => ({
  items: [],
  rates: {
    taxRate: 2,
    vatRate: 15,
    serviceCharge: 10,
  },

  setRates: (newRates) => {
    set((state) => ({
      rates: { ...state.rates, ...newRates },
    }));
  },

  addItem: (newItem) => {
    const cartItemId = generateCartItemId(
      newItem.menuItemId,
      newItem.variantId,
      newItem.addons
    );

    const subtotal = calculateSubtotal(
      newItem.unitPrice,
      newItem.quantity,
      newItem.addons
    );

    set((state) => {
      const existingItemIndex = state.items.findIndex((item) => item.id === cartItemId);

      if (existingItemIndex >= 0) {
        const updatedItems = [...state.items];
        const existingItem = updatedItems[existingItemIndex];
        const newQuantity = existingItem.quantity + newItem.quantity;

        updatedItems[existingItemIndex] = {
          ...existingItem,
          quantity: newQuantity,
          subtotal: calculateSubtotal(existingItem.unitPrice, newQuantity, existingItem.addons),
        };

        return { items: updatedItems };
      }

      return {
        items: [
          ...state.items,
          {
            ...newItem,
            id: cartItemId,
            subtotal,
          },
        ],
      };
    });
  },

  removeItem: (itemId) => {
    set((state) => ({
      items: state.items.filter((item) => item.id !== itemId),
    }));
  },

  updateQuantity: (itemId, quantity) => {
    if (quantity <= 0) {
      get().removeItem(itemId);
      return;
    }

    set((state) => ({
      items: state.items.map((item) =>
        item.id === itemId
          ? {
              ...item,
              quantity,
              subtotal: calculateSubtotal(item.unitPrice, quantity, item.addons),
            }
          : item
      ),
    }));
  },

  updateInstructions: (itemId, instructions) => {
    set((state) => ({
      items: state.items.map((item) =>
        item.id === itemId ? { ...item, specialInstructions: instructions } : item
      ),
    }));
  },

  clearCart: () => {
    set({ items: [] });
  },

  getItemCount: () => {
    return get().items.reduce((total, item) => total + item.quantity, 0);
  },

  getSubtotal: () => {
    return get().items.reduce((total, item) => total + item.subtotal, 0);
  },

  getTaxAndVat: () => {
    const { rates } = get();
    const subtotal = get().getSubtotal();
    return subtotal * ((rates.taxRate + rates.vatRate) / 100);
  },

  getServiceCharge: (orderType = 'DINE_IN') => {
    if (orderType !== 'DINE_IN') return 0;
    const { rates } = get();
    return get().getSubtotal() * (rates.serviceCharge / 100);
  },

  getTax: (taxRate) => {
    if (typeof taxRate === 'number') {
      return get().getSubtotal() * taxRate;
    }
    return get().getTaxAndVat();
  },

  getTotal: (orderTypeOrTaxRate = 'DINE_IN', discount = 0) => {
    const subtotal = get().getSubtotal();
    if (typeof orderTypeOrTaxRate === 'number') {
      return Math.max(0, subtotal + subtotal * orderTypeOrTaxRate - discount);
    }
    const taxAndVat = get().getTaxAndVat();
    const serviceCharge = get().getServiceCharge(orderTypeOrTaxRate);
    return Math.max(0, subtotal + taxAndVat + serviceCharge - discount);
  },
}));
