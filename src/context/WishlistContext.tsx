import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { trackEvent } from '../services/analyticsService';
import {
  loadWishlistFromStorage,
  saveWishlistToStorage,
} from '../services/wishlistStorage';

interface WishlistContextValue {
  wishlistIds: string[];
  wishlistCount: number;
  isWishlisted: (productId: string) => boolean;
  toggleWishlist: (productId: string) => boolean;
  removeWishlist: (productId: string) => void;
  clearWishlist: () => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => loadWishlistFromStorage());

  useEffect(() => {
    saveWishlistToStorage(wishlistIds);
  }, [wishlistIds]);

  const value = useMemo<WishlistContextValue>(() => {
    const idSet = new Set(wishlistIds);
    return {
      wishlistIds,
      wishlistCount: wishlistIds.length,
      isWishlisted: (productId) => idSet.has(productId),
      toggleWishlist: (productId) => {
        const exists = idSet.has(productId);
        setWishlistIds((prev) =>
          prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId],
        );
        trackEvent('wishlist_toggle', { productId, saved: !exists });
        return !exists;
      },
      removeWishlist: (productId) => {
        setWishlistIds((prev) => prev.filter((id) => id !== productId));
      },
      clearWishlist: () => {
        setWishlistIds([]);
      },
    };
  }, [wishlistIds]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return ctx;
}
