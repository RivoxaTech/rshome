// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { NavDropdown } from "./NavDropdown";

afterEach(cleanup);

const links = [
  { label: "Tableware", href: "/category/tableware" },
  { label: "Plates", href: "/category/plates", nested: true },
  { label: "Home Decor", href: "/category/home-decor" },
];

describe("NavDropdown", () => {
  it("shows the category links only once opened, each pointing at its own slug", async () => {
    const user = userEvent.setup();
    render(<NavDropdown label="Categories" links={links} />);

    const trigger = screen.getByRole("button", { name: "Categories" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Home Decor" })).toBeNull();

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Home Decor" })).toHaveAttribute("href", "/category/home-decor");
    expect(screen.getByRole("link", { name: "Plates" })).toHaveAttribute("href", "/category/plates");
  });

  it("closes on Escape, on an outside click and when a link is chosen", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <NavDropdown label="Categories" links={links} />
        <p>elsewhere</p>
      </div>,
    );
    const trigger = screen.getByRole("button", { name: "Categories" });

    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    await user.click(screen.getByText("elsewhere"));
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    await user.click(screen.getByRole("link", { name: "Tableware" }));
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});
