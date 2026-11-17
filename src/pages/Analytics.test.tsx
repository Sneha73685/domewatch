import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import Analytics from "./Analytics";

// Analytics shows sample data. jsdom has no layout, so the Recharts charts render
// at zero size; these tests cover the page's content and actions, not the charts.

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("Analytics", () => {
  it("shows its sections and labels the figures as sample data", () => {
    renderWithProviders(<Analytics />, { role: "operator" });

    expect(screen.getByRole("heading", { name: "Analytics Dashboard" })).toBeInTheDocument();
    expect(screen.getByText("Weekly Detections")).toBeInTheDocument();
    expect(screen.getByText("System Performance")).toBeInTheDocument();
    expect(screen.getByText(/Sample analytics \(demo data\)/)).toBeInTheDocument();
  });

  it.each([
    ["Filter", "Filters"],
    ["Export", "Export"],
  ])("'%s' reports that it is not available", async (buttonName, toastTitle) => {
    const { user } = renderWithProviders(<Analytics />, { role: "operator" });

    await user.click(screen.getByRole("button", { name: new RegExp(buttonName) }));

    expect(await screen.findByText(toastTitle, { selector: "[data-title]" })).toBeInTheDocument();
    expect(screen.getByText("Not available in this prototype: analytics are sample data.")).toBeInTheDocument();
  });
});
