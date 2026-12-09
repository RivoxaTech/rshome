/**
 * The cart's size limits, in a module with no imports: `cart/schemas.ts` enforces them on the
 * server and the storefront's client components (the cart provider, the quantity stepper, the
 * stored-cart reader) read them in the browser. They used to live in `schemas.ts`, and importing
 * that file from a `"use client"` component shipped all of Zod to every storefront page
 * (ARCHITECTURE.md §5, 8 Oct 2026).
 */
export const MAX_CART_LINES = 50;
export const MAX_LINE_QUANTITY = 99;
