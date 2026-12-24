import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { useCatalogue } from './CatalogueContext';
import { useSiteSettings } from './SiteSettingsContext';
import { trackEvent } from '../services/analyticsService';
import {
  clearCartStorage,
  loadCartFromStorage,
  saveCartToStorage,
} from '../services/cartStorage';
import type { CartItem, Product } from '../types/store';

interface CartState {
  items: CartItem[];
  isDrawerOpen: boolean;
}

type CartAction =
  | { type: 'ADD_ITEM'; payload: { product: Product; variantLabel: string; unitPrice: number; quantity: number } }
  | { type: 'UPDATE_QUANTITY'; payload: { productId: string; variantLabel: string; quantity: number } }
  | { type: 'REMOVE_ITEM'; payload: { productId: string; variantLabel: string } }
  | { type: 'CLEAR_CART' }
  | { type: 'SET_DRAWER_OPEN'; payload: boolean };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const { product, variantLabel, unitPrice, quantity } = action.payload;
      const safeQty = Math.max(1, Math.min(99, Math.round(quantity)));
      const existingIndex = state.items.findIndex(
        (item) => item.productId === product.id && item.variantLabel === variantLabel,
      );

      if (existingIndex >= 0) {
        const updated = state.items.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: Math.min(99, item.quantity + safeQty) }
            : item,
        );
        return { ...state, items: updated };
      }

      const newItem: CartItem = {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        image: product.image,
        variantLabel,
        unitPrice,
        quantity: safeQty,
      };
      return { ...state, items: [...state.items, newItem] };
    }

    case 'UPDATE_QUANTITY': {
      const { productId, variantLabel, quantity } = action.payload;
      if (quantity <= 0) {
        return {
          ...state,
          items: state.items.filter(
            (item) => !(item.productId === productId && item.variantLabel === variantLabel),
          ),
        };
      }
      const boundedQty = Math.min(99, Math.round(quantity));
      return {
        ...state,
        items: state.items.map((item) =>
          item.productId === productId && item.variantLabel === variantLabel
            ? { ...item, quantity: boundedQty }
            : item,
        ),
      };
    }

    case 'REMOVE_ITEM': {
      const { productId, variantLabel } = action.payload;
      return {
        ...state,
        items: state.items.filter(
          (item) => !(item.productId === productId && item.variantLabel === variantLabel),
        ),
      };
    }

    case 'CLEAR_CART':
      return { ...state, items: [] };

    case 'SET_DRAWER_OPEN':
      return { ...state, isDrawerOpen: action.payload };

    default:
      return state;
  }
}

export interface CartContextValue {
  items: CartItem[];
  totalItems: number;
  subtotal: number;
  shippingEstimate: number;
  totalEstimate: number;
  freeShippingRemaining: number;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (product: Product, options?: { variantLabel?: string; unitPrice?: number; quantity?: number; openDrawer?: boolean }) => void;
  updateQuantity: (productId: string, variantLabel: string, quantity: number) => void;
  removeItem: (productId: string, variantLabel: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { settings } = useSiteSettings();
  const { products } = useCatalogue();
  const [state, dispatch] = useReducer(cartReducer, undefined, () => ({
    items: loadCartFromStorage(),
    isDrawerOpen: false,
  }));

  // Keep cart unit prices, names, and images synced with live catalogue updates
  const syncedItems = useMemo(() => {
    if (state.items.length === 0) return state.items;
    const productMap = new Map(products.map((p) => [p.id, p]));
    return state.items.map((item) => {
      const liveProduct = productMap.get(item.productId);
      if (!liveProduct) return item;
      const matchedVariant = liveProduct.variants?.find((v) => v.label === item.variantLabel);
      const liveUnitPrice = matchedVariant
        ? matchedVariant.price
        : liveProduct.packSize === item.variantLabel
          ? liveProduct.price
          : item.unitPrice;
      if (
        liveUnitPrice === item.unitPrice &&
        liveProduct.name === item.name &&
        liveProduct.image === item.image &&
        liveProduct.slug === item.slug
      ) {
        return item;
      }
      return {
        ...item,
        name: liveProduct.name,
        image: liveProduct.image,
        slug: liveProduct.slug,
        unitPrice: liveUnitPrice,
      };
    });
  }, [state.items, products]);

  useEffect(() => {
    saveCartToStorage(syncedItems);
  }, [syncedItems]);

  const value = useMemo<CartContextValue>(() => {
    const totalItems = syncedItems.reduce((sum, item) => sum + item.quantity, 0);
    const subtotal = syncedItems.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const shippingEstimate =
      subtotal === 0 || subtotal >= settings.freeShippingThreshold
        ? 0
        : settings.demoShippingFee;
    const totalEstimate = subtotal + shippingEstimate;
    const freeShippingRemaining = Math.max(0, settings.freeShippingThreshold - subtotal);

    return {
      items: syncedItems,
      totalItems,
      subtotal,
      shippingEstimate,
      totalEstimate,
      freeShippingRemaining,
      isDrawerOpen: state.isDrawerOpen,
      openDrawer: () => dispatch({ type: 'SET_DRAWER_OPEN', payload: true }),
      closeDrawer: () => dispatch({ type: 'SET_DRAWER_OPEN', payload: false }),
      addItem: (product, options) => {
        const variantLabel = options?.variantLabel ?? product.packSize;
        const unitPrice = options?.unitPrice ?? product.price;
        const quantity = options?.quantity ?? 1;
        dispatch({
          type: 'ADD_ITEM',
          payload: { product, variantLabel, unitPrice, quantity },
        });
        trackEvent('add_to_cart', {
          productId: product.id,
          variantLabel,
          quantity,
          unitPrice,
        });
        if (options?.openDrawer) {
          dispatch({ type: 'SET_DRAWER_OPEN', payload: true });
        }
      },
      updateQuantity: (productId, variantLabel, quantity) => {
        dispatch({ type: 'UPDATE_QUANTITY', payload: { productId, variantLabel, quantity } });
      },
      removeItem: (productId, variantLabel) => {
        dispatch({ type: 'REMOVE_ITEM', payload: { productId, variantLabel } });
        trackEvent('remove_from_cart', { productId, variantLabel });
      },
      clearCart: () => {
        dispatch({ type: 'CLEAR_CART' });
        clearCartStorage();
      },
    };
  }, [syncedItems, state.isDrawerOpen, settings.freeShippingThreshold, settings.demoShippingFee]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
