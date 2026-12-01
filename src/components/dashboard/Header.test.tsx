import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { Header } from "./Header";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("Header menus", () => {
  it("labels notifications as demo data and only makes actionable items clickable", async () => {
    const { user } = renderWithProviders(<Header />, {
      role: "operator",
      routes: { "/alerts": <p>Alerts page</p> },
    });

    await user.click(screen.getByRole("button", { name: "Notifications (2 unread)" }));

    expect(await screen.findByText("· demo")).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: /System Update/ })).toHaveAttribute("data-disabled");

    await user.click(screen.getByRole("menuitem", { name: /Critical Alert/ }));
    expect(screen.getByText("Alerts page")).toBeInTheDocument();
  });

  it("marks Profile as coming soon and opens Settings", async () => {
    const { user } = renderWithProviders(<Header />, {
      role: "operator",
      routes: { "/settings": <p>Settings page</p> },
    });

    await user.click(screen.getByRole("button", { name: /Operator/ }));

    expect(await screen.findByRole("menuitem", { name: "Profile Coming soon" })).toHaveAttribute("data-disabled");
    await user.click(screen.getByRole("menuitem", { name: "Settings" }));
    expect(screen.getByText("Settings page")).toBeInTheDocument();
  });
});
