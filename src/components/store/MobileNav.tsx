"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon, ICON_PATHS } from "@/components/ui/Icon";
import type { StoreNavItem } from "@/components/store/nav-items";

const ROW = "flex w-full items-center justify-between text-[11px] tracking-[0.22em] uppercase";

/**
 * The phone menu. A plain item is a link; an item with children (Categories) is a row with a ">"
 * that moves to a second level in place — a back arrow, the title and the whole list — instead of
 * unfolding under the row, so a store with many categories never turns the menu into one long
 * scroll. Only that second list scrolls, inside a capped height.
 */
export function MobileNav({ items, onNavigate }: { items: StoreNavItem[]; onNavigate: () => void }) {
  const [openLabel, setOpenLabel] = useState<string | null>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  // Where focus returns when the user goes back (and not on first render).
  const returnTo = useRef<string | null>(null);

  const current = items.find((item) => item.children && item.label === openLabel);

  useEffect(() => {
    if (current) backRef.current?.focus();
    else if (returnTo.current) rowRefs.current.get(returnTo.current)?.focus();
  }, [current]);

  if (current?.children) {
    return (
      <div id="store-mobile-nav" className="slide-in">
        <button
          type="button"
          ref={backRef}
          onClick={() => {
            returnTo.current = current.label;
            setOpenLabel(null);
          }}
          className={`${ROW} justify-start gap-2`}
        >
          <Icon d={ICON_PATHS.chevronLeft} className="h-4 w-4" />
          {current.label}
        </button>
        <ul className="border-border/60 mt-2.5 max-h-[55vh] overflow-y-auto border-t pt-1">
          {current.children.map((link) => (
            <li key={link.href}>
              <Link
                href={link.href}
                onClick={onNavigate}
                className={`block py-1.5 text-[11px] tracking-[0.2em] uppercase ${link.nested ? "text-muted-foreground pl-6" : ""}`}
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div id="store-mobile-nav" className="grid gap-4">
      {items.map((item) =>
        item.children ? (
          <button
            key={item.label}
            type="button"
            ref={(node) => {
              if (node) rowRefs.current.set(item.label, node);
              else rowRefs.current.delete(item.label);
            }}
            onClick={() => setOpenLabel(item.label)}
            className={ROW}
          >
            {item.label}
            <Icon d={ICON_PATHS.chevronRight} className="h-[18px] w-[18px]" />
          </button>
        ) : (
          <Link key={item.label} href={item.href} onClick={onNavigate} className="text-[11px] tracking-[0.22em] uppercase">
            {item.label}
          </Link>
        ),
      )}
    </div>
  );
}
