import { describe, expect, it } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import Alerts from "./Alerts";

describe("Alerts", () => {
  it("resolves an alert locally and says the change is not saved", async () => {
    const { user } = renderWithProviders(<Alerts />, { role: "operator" });
    const resolve = screen.getByRole("button", { name: "Resolve: RF Signal Detected" });
    const card = resolve.closest("div.rounded-lg") as HTMLElement;
    expect(within(card).getByText("Investigating")).toBeInTheDocument();

    await user.click(resolve);

    expect(within(card).getByText("Resolved")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Resolve: RF Signal Detected" })).not.toBeInTheDocument();
    expect(await screen.findByText("Resolved: RF Signal Detected")).toBeInTheDocument();
    expect(screen.getByText(/Demo data only: the change is not saved/)).toBeInTheDocument();
  });

  it("only offers Resolve for active and investigating alerts", () => {
    renderWithProviders(<Alerts />, { role: "operator" });

    expect(screen.getAllByRole("button", { name: /^Resolve:/ })).toHaveLength(2);
  });

  it.each([
    "Respond: Unauthorized Drone in Zone A (coming soon)",
    "Details: System Update Available (coming soon)",
    "View Resolved Alerts Coming soon",
    "Export Alert Log Coming soon",
  ])("'%s' is disabled and labelled as coming soon", (buttonName) => {
    renderWithProviders(<Alerts />, { role: "operator" });

    expect(screen.getByRole("button", { name: buttonName })).toBeDisabled();
  });
});
