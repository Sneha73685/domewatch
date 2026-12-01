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

  it.each(["Filters Coming soon", "Export Coming soon"])("'%s' is disabled and labelled", (buttonName) => {
    renderWithProviders(<Analytics />, { role: "operator" });

    expect(screen.getByRole("button", { name: buttonName })).toBeDisabled();
  });
});
