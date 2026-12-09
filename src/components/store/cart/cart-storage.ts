import { MAX_CART_LINES, MAX_LINE_QUANTITY } from "@/features/cart/limits";
import type { CartInput } from "@/features/cart/schemas";

/** Only ids, quantities and a coupon code live in the browser (ARCHITECTURE.md §4.1), never prices. */
export const CART_STORAGE_KEY = "cart.v1";

export const EMPTY_CART: CartInput = { lines: [], couponCode: null };

const MAX_COUPON_CODE_LENGTH = 50;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function positiveInteger(value: unknown, max: number): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= max ? value : null;
}

/**
 * The stored cart's shape check, written by hand instead of `cartInputSchema.safeParse`: this
 * module is in every storefront page's client bundle, and importing the schema shipped all of
 * Zod to the browser (ARCHITECTURE.md §5). It accepts exactly what the schema accepts for a
 * stored cart — `cart-storage.test.ts` proves the two agree — and strips anything else. A line
 * that can't be read means corrupt storage, so the whole cart is refused (null); a coupon code
 * that can't be read is only dropped (S22 BUG-01). The server re-validates every quote with the
 * real schema, so nothing depends on this check alone.
 */
export function parseStoredCart(value: unknown): CartInput | null {
  if (!isRecord(value) || !Array.isArray(value.lines) || value.lines.length > MAX_CART_LINES) return null;
  const lines: CartInput["lines"] = [];
  for (const line of value.lines) {
    if (!isRecord(line)) return null;
    const variantId = positiveInteger(line.variantId, Number.MAX_SAFE_INTEGER);
    const quantity = positiveInteger(line.quantity, MAX_LINE_QUANTITY);
    if (variantId === null || quantity === null) return null;
    lines.push({ variantId, quantity });
  }
  const code = typeof value.couponCode === "string" ? value.couponCode.trim() : "";
  return { lines, couponCode: code.length > 0 && code.length <= MAX_COUPON_CODE_LENGTH ? code : null };
}

/** Anything unreadable (old shape, tampered, private mode) is treated as an empty cart. */
function readStoredCart(): CartInput {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return EMPTY_CART;
    return parseStoredCart(JSON.parse(raw)) ?? EMPTY_CART;
  } catch {
    return EMPTY_CART;
  }
}

function writeStoredCart(cart: CartInput): void {
  try {
    window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Storage full or blocked: the cart still works for this page view.
  }
}

let current: CartInput | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

/**
 * The stored cart as an external store for `useSyncExternalStore`: read lazily from
 * localStorage on the first client access, written through on every change.
 */
export const cartStore = {
  get(): CartInput {
    if (current === null) current = readStoredCart();
    return current;
  },
  /** The server has no storage; hydration starts from an empty cart and the client fills it in. */
  getServerSnapshot(): CartInput {
    return EMPTY_CART;
  },
  set(cart: CartInput): void {
    current = cart;
    writeStoredCart(cart);
    notify();
  },
  /** Re-reads storage after another tab changed it (the `storage` event). */
  reload(): CartInput {
    current = readStoredCart();
    notify();
    return current;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
