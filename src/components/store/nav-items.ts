export type StoreNavItem = {
  label: string;
  href: string;
  /** A dropdown: when present, `href` is unused and the item renders as a menu of these links. */
  children?: StoreNavLink[];
};

export type StoreNavLink = {
  label: string;
  href: string;
  /** A sub-category, shown indented under its parent. */
  nested?: boolean;
};

type NavCategory = { id: number; parentId: number | null; name: string; slug: string };

/**
 * The header's menu (REQUIREMENTS.md SF-01). Home, Shop, Wholesale, About and Contact are fixed pages; every
 * category comes from the database (the panel's Categories page), so a category the owner adds,
 * renames or hides shows up in the menu on the very next request. No category name or slug is
 * written in code: the old hard-coded links pointed at the demo's slugs and 404'd as soon as the
 * real categories had different ones.
 *
 * Categories go in one "Categories" dropdown rather than as separate links, because a store can
 * have a dozen of them and a row of twelve would not fit the header. `categories` is expected in
 * display order and already limited to the visible ones (`getStoreCategories`); each sub-category
 * is listed right under its parent.
 */
export function buildNavItems(categories: readonly NavCategory[], options: { wholesale: boolean }): StoreNavItem[] {
  const links: StoreNavLink[] = [];
  for (const parent of categories.filter((category) => category.parentId === null)) {
    links.push({ label: parent.name, href: `/category/${parent.slug}` });
    for (const child of categories.filter((category) => category.parentId === parent.id)) {
      links.push({ label: child.name, href: `/category/${child.slug}`, nested: true });
    }
  }

  return [
    { label: "Home", href: "/" },
    { label: "Shop", href: "/shop" },
    ...(links.length > 0 ? [{ label: "Categories", href: "/shop", children: links }] : []),
    ...(options.wholesale ? [{ label: "Wholesale", href: "/wholesale" }] : []),
    { label: "About", href: "/about" },
    { label: "Contact", href: "/contact" },
  ];
}
