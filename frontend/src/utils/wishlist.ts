import { useState, useEffect, useCallback } from 'react';

const WISHLIST_STORAGE_KEY = 'beliin_wishlist_ids';
const WISHLIST_EVENT = 'beliin:wishlist-updated';

function readWishlistIds(): number[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'number') : [];
  } catch {
    return [];
  }
}

export function useWishlist() {
  const [wishlistIds, setWishlistIds] = useState<number[]>(() => readWishlistIds());

  useEffect(() => {
    const sync = () => setWishlistIds(readWishlistIds());
    window.addEventListener(WISHLIST_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(WISHLIST_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const isWishlisted = useCallback(
    (productId: number) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const toggleWishlist = useCallback((productId: number): boolean => {
    const current = readWishlistIds();
    const exists = current.includes(productId);
    const next = exists ? current.filter((id) => id !== productId) : [...current, productId];
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
    setWishlistIds(next);
    window.dispatchEvent(new Event(WISHLIST_EVENT));
    return !exists;
  }, []);

  return { wishlistIds, isWishlisted, toggleWishlist };
}
