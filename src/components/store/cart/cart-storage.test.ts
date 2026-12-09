import { describe, expect, it } from "vitest";
import { cartInputSchema } from "@/features/cart/schemas";
import { parseStoredCart } from "./cart-storage";

/**
 * `parseStoredCart` is the browser's hand-written copy of `cartInputSchema` (the schema itself
 * stays out of the storefront bundle). These samples run through both so the copy can't drift:
 * same accept/refuse decision, same parsed value.
 */
const samples: Array<[string, unknown]> = [
  ["a valid cart", { lines: [{ variantId: 1, quantity: 2 }], couponCode: "WELCOME10" }],
  ["an empty cart", { lines: [], couponCode: null }],
  ["no coupon key at all", { lines: [{ variantId: 7, quantity: 1 }] }],
  ["smuggled fields are stripped", { lines: [{ variantId: 1, quantity: 2, unitPrice: 5 }], couponCode: " save10 ", total: 9 }],
  ["a blank coupon is null", { lines: [{ variantId: 1, quantity: 1 }], couponCode: "   " }],
  ["an unreadable coupon is dropped, not fatal", { lines: [{ variantId: 1, quantity: 1 }], couponCode: 42 }],
  ["an over-long coupon is dropped, not fatal", { lines: [{ variantId: 1, quantity: 1 }], couponCode: "C".repeat(51) }],
  ["a 50-character coupon is kept", { lines: [{ variantId: 1, quantity: 1 }], couponCode: "C".repeat(50) }],
  ["the quantity cap", { lines: [{ variantId: 1, quantity: 99 }] }],
  ["over the quantity cap", { lines: [{ variantId: 1, quantity: 100 }] }],
  ["a zero quantity", { lines: [{ variantId: 1, quantity: 0 }] }],
  ["a fractional quantity", { lines: [{ variantId: 1, quantity: 1.5 }] }],
  ["a string variant id", { lines: [{ variantId: "x", quantity: 1 }] }],
  ["a zero variant id", { lines: [{ variantId: 0, quantity: 1 }] }],
  ["a NaN variant id", { lines: [{ variantId: Number.NaN, quantity: 1 }] }],
  ["a line that is not an object", { lines: [3] }],
  ["lines that are not an array", { lines: "nope" }],
  ["too many lines", { lines: Array.from({ length: 51 }, (_, i) => ({ variantId: i + 1, quantity: 1 })) }],
  ["exactly the line cap", { lines: Array.from({ length: 50 }, (_, i) => ({ variantId: i + 1, quantity: 1 })) }],
  ["not an object", "cart"],
  ["null", null],
  ["an array", [{ variantId: 1, quantity: 1 }]],
];

describe("parseStoredCart", () => {
  it.each(samples)("agrees with cartInputSchema on %s", (_label, sample) => {
    const expected = cartInputSchema.safeParse(sample);
    const actual = parseStoredCart(sample);
    if (expected.success) expect(actual).toEqual(expected.data);
    else expect(actual).toBeNull();
  });
});
