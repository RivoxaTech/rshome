// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileNav } from "./MobileNav";
import type { StoreNavItem } from "./nav-items";

afterEach(cleanup);

const items: StoreNavItem[] = [
  { label: "Home", href: "/" },
  {
    label: "Categories",
    href: "/shop",
    children: [
      { label: "Tableware", href: "/category/tableware" },
      { label: "Plates", href: "/category/plates", nested: true },
    ],
  },
  { label: "Contact", href: "/contact" },
];

describe("MobileNav", () => {
  it("shows the main items first, with the categories hidden behind one row", () => {
    render(<MobileNav items={items} onNavigate={() => {}} />);
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("button", { name: "Categories" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Tableware" })).toBeNull();
  });

  it("moves to the category list in place, and back with the back button", async () => {
    const user = userEvent.setup();
    render(<MobileNav items={items} onNavigate={() => {}} />);

    await user.click(screen.getByRole("button", { name: "Categories" }));
    expect(screen.getByRole("link", { name: "Tableware" })).toHaveAttribute("href", "/category/tableware");
    expect(screen.getByRole("link", { name: "Plates" })).toHaveAttribute("href", "/category/plates");
    expect(screen.queryByRole("link", { name: "Home" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Categories" }));
    expect(screen.getByRole("link", { name: "Home" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Tableware" })).toBeNull();
  });

  it("tells the header to close when a link is chosen", async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    render(<MobileNav items={items} onNavigate={onNavigate} />);
    await user.click(screen.getByRole("button", { name: "Categories" }));
    await user.click(screen.getByRole("link", { name: "Tableware" }));
    expect(onNavigate).toHaveBeenCalledTimes(1);
  });
});
