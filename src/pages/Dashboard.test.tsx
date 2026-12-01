import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import Dashboard from "./Dashboard";

// Dashboard figures are demo data; these tests cover role-dependent rendering,
// navigation and sign-out, not the accuracy of any metric.

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

const sidebar = () => screen.getByRole("complementary");

describe("Dashboard (operator)", () => {
  it("shows the operator console with full navigation", () => {
    renderWithProviders(<Dashboard />, { role: "operator" });

    expect(screen.getByText("Command Center")).toBeInTheDocument();
    expect(screen.queryByText("Monitoring Mode")).not.toBeInTheDocument();
    expect(screen.getByText("Currently active")).toBeInTheDocument();

    const nav = within(sidebar());
    expect(nav.getByRole("link", { name: "Countermeasures" })).toHaveAttribute("href", "/countermeasures");
    expect(nav.getByRole("link", { name: "Operators" })).toHaveAttribute("href", "/operators");
    expect(nav.getByRole("link", { name: "Settings" })).toHaveAttribute("href", "/settings");
  });

  it("labels its figures as demo data", () => {
    renderWithProviders(<Dashboard />, { role: "operator" });

    expect(screen.getByText(/Operator Console • Demo data/)).toBeInTheDocument();
    expect(screen.queryByText(/v2\.4\.0/)).not.toBeInTheDocument();
    expect(screen.queryByText(/All activity is logged/)).not.toBeInTheDocument();
  });
});

describe("Dashboard (personnel)", () => {
  it("shows monitoring mode and restricts navigation", () => {
    renderWithProviders(<Dashboard />, { role: "personnel" });

    expect(screen.getByText("Monitoring Mode")).toBeInTheDocument();
    expect(screen.getByText("Monitoring System")).toBeInTheDocument();
    expect(screen.getByText("Monitoring clearance")).toBeInTheDocument();

    const nav = within(sidebar());
    expect(nav.getByRole("button", { name: "Countermeasures Operators only" })).toBeDisabled();
    expect(nav.queryByRole("link", { name: "Countermeasures" })).not.toBeInTheDocument();
    expect(nav.queryByRole("link", { name: "Operators" })).not.toBeInTheDocument();
    expect(nav.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
  });

  it("has no links to the non-existent logs and reports pages (regression)", () => {
    renderWithProviders(<Dashboard />, { role: "personnel" });

    const nav = within(sidebar());
    expect(nav.queryByText("Monitoring Logs")).not.toBeInTheDocument();
    expect(nav.queryByText("Reports")).not.toBeInTheDocument();
  });
});

describe("Dashboard navigation", () => {
  it("navigates from the sidebar", async () => {
    const { user } = renderWithProviders(<Dashboard />, {
      role: "operator",
      routes: { "/alerts": <p>Alerts page</p> },
    });

    await user.click(within(sidebar()).getByRole("link", { name: "Alerts" }));

    expect(screen.getByText("Alerts page")).toBeInTheDocument();
  });

  it("exposes the brand as a keyboard-reachable link to the dashboard", () => {
    renderWithProviders(<Dashboard />, { role: "operator" });

    expect(within(sidebar()).getByRole("link", { name: "DomeWatch dashboard" })).toHaveAttribute("href", "/dashboard");
    expect(screen.getByRole("link", { name: /DomeWatch Command Center/ })).toHaveAttribute("href", "/dashboard");
  });

  it("opens the mobile navigation as a named dialog without accessibility errors", async () => {
    const consoleError = vi.spyOn(console, "error");
    const consoleWarn = vi.spyOn(console, "warn");
    const { user } = renderWithProviders(<Dashboard />, { role: "operator" });

    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));

    const dialog = await screen.findByRole("dialog", { name: "Navigation menu" });
    expect(within(dialog).getByRole("link", { name: "Alerts" })).toBeInTheDocument();
    const messages = [...consoleError.mock.calls, ...consoleWarn.mock.calls].map(call => String(call[0]));
    expect(messages.filter(message => /DialogContent|Description/.test(message))).toEqual([]);
  });

  it("names its icon-only header buttons", () => {
    renderWithProviders(<Dashboard />, { role: "operator" });

    expect(screen.getByRole("button", { name: "Open navigation menu" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Notifications (2 unread)" })).toBeInTheDocument();
  });
});

describe("Sign-out", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("clears the stored role and returns to the home page", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { user } = renderWithProviders(<Dashboard />, {
      role: "personnel",
      userOptions: { advanceTimers: vi.advanceTimersByTime },
    });

    await user.click(within(sidebar()).getByRole("button", { name: "Log Out" }));

    expect(localStorage.getItem("userRole")).toBeNull();
    expect(await screen.findByText("Logged out successfully")).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(screen.getByText("Landing page")).toBeInTheDocument();
  });
});
