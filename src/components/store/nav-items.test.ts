import { describe, expect, it } from "vitest";
import { buildNavItems } from "./nav-items";

const categories = [
  { id: 1, parentId: null, name: "Tableware", slug: "tableware" },
  { id: 2, parentId: null, name: "Platters & Trays", slug: "platters-trays" },
  { id: 3, parentId: 1, name: "Plates", slug: "plates" },
  { id: 4, parentId: null, name: "Home Decor", slug: "home-decor" },
];

describe("buildNavItems", () => {
  it("lists every category in one dropdown, linked by its own slug and named by its own name", () => {
    const items = buildNavItems(categories, { wholesale: true });
    expect(items.map((item) => item.label)).toEqual(["Home", "Shop", "Categories", "Wholesale", "About", "Contact"]);
    expect(items[2].children).toEqual([
      { label: "Tableware", href: "/category/tableware" },
      { label: "Plates", href: "/category/plates", nested: true },
      { label: "Platters & Trays", href: "/category/platters-trays" },
      { label: "Home Decor", href: "/category/home-decor" },
    ]);
  });

  it("follows a rename: the menu has no copy of a category's name or slug of its own", () => {
    const renamed = categories.map((category) => (category.id === 2 ? { ...category, name: "Serving Trays", slug: "serving-trays" } : category));
    const links = buildNavItems(renamed, { wholesale: true })[2].children!;
    expect(links).toContainEqual({ label: "Serving Trays", href: "/category/serving-trays" });
    expect(links.map((link) => link.label)).not.toContain("Platters & Trays");
  });

  it("drops the dropdown when there are no categories, and Wholesale when the feature is off", () => {
    expect(buildNavItems([], { wholesale: false }).map((item) => item.label)).toEqual(["Home", "Shop", "About", "Contact"]);
  });
});
