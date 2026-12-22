"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Icon, ICON_PATHS } from "@/components/ui/Icon";
import type { StoreNavLink } from "@/components/store/nav-items";

/**
 * The desktop header's "Categories" menu: a floating panel under the trigger, scrolling if the
 * list is long. Opens on click (not hover, so it behaves the same with a mouse or the keyboard),
 * closes on Esc, on a click anywhere else, on tabbing out, and when a link is chosen. The phone
 * menu has its own drill-down (`MobileNav`).
 */
export function NavDropdown({ label, links }: { label: string; links: StoreNavLink[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="relative"
      // Tabbing out of the menu closes it (focus moving to another element outside this block).
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="hover:text-champagne inline-flex items-center gap-2 text-[11px] tracking-[0.22em] uppercase transition-colors"
      >
        {label}
        <Icon d={ICON_PATHS.chevronDown} className={`h-3.5 w-3.5 transition-transform duration-300 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        // pt-4 is a transparent bridge so the panel sits a little below the trigger without a dead gap.
        <div className="absolute top-full left-1/2 z-10 -translate-x-1/2 pt-4">
          <div className="bg-background border-border shadow-soft max-h-[70vh] min-w-60 overflow-y-auto border py-3">
            <ul id={listId}>
              {links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={`hover:text-champagne block py-2 pr-6 text-[11px] tracking-[0.18em] uppercase transition-colors ${
                      link.nested ? "text-muted-foreground pl-10" : "pl-6"
                    }`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
