import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import Landing from "./Landing";

const renderLanding = () =>
  renderWithProviders(<Landing />, {
    route: "/",
    path: "/",
    routes: { "/login": <p>Login page</p> },
  });

describe("Landing page", () => {
  it.each([0, 1])("Access System button %i opens the login page", async (index) => {
    const { user } = renderLanding();

    const buttons = screen.getAllByRole("button", { name: /Access System/ });
    expect(buttons).toHaveLength(2);
    await user.click(buttons[index]);

    expect(screen.getByText("Login page")).toBeInTheDocument();
  });

  it("keeps the decorative hero overlay from intercepting clicks on the upper button (regression)", () => {
    renderLanding();

    const upperButton = screen.getAllByRole("button", { name: /Access System/ })[0];
    const hero = upperButton.closest(".relative.overflow-hidden") as HTMLElement;
    const overlay = hero.querySelector(":scope > .absolute.inset-0") as HTMLElement;

    expect(overlay).toHaveClass("pointer-events-none");
    expect(overlay).toHaveAttribute("aria-hidden", "true");
    // The content is positioned so it paints above the overlay.
    expect(overlay.nextElementSibling).toHaveClass("relative");
  });

  it("has no other controls: the Access System buttons are the only interactive elements", () => {
    renderLanding();

    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
  });

  it.each([
    ["Dual Detection", "Partial", /AI visual detection \(YOLOv8\) works today; RF detection is coming soon/],
    ["Real-time Alerts", "Demo", /sample data/],
    ["Portable Setup", "Coming soon", null],
    ["Targeted Jamming", "Coming soon", /simulation/],
  ])("labels the %s feature card as %s", (title, status, note) => {
    renderLanding();

    const card = screen.getByRole("heading", { name: title }).parentElement as HTMLElement;
    expect(within(card).getByText(status)).toBeInTheDocument();
    if (note) expect(within(card).getByText(note)).toBeInTheDocument();
    // The card itself has no hover styling that would suggest it is clickable.
    expect((card.parentElement as HTMLElement).className).not.toMatch(/hover:/);
  });
});
