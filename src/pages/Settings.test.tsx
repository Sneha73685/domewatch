import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import Settings from "./Settings";

describe("Settings", () => {
  it("names every switch and the sensitivity slider", async () => {
    const { user } = renderWithProviders(<Settings />, { role: "operator" });

    expect(screen.getByRole("switch", { name: "Dark Mode" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Detection Sensitivity" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Notifications" }));
    expect(screen.getByRole("switch", { name: "Enable Notifications" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Alert Sounds" })).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "System" }));
    expect(screen.getByRole("switch", { name: "Automatic Updates" })).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Usage Telemetry" })).toBeInTheDocument();
  });

  it("switches the application theme with the Dark Mode switch", async () => {
    const { user } = renderWithProviders(<Settings />, { role: "operator" });
    const darkMode = screen.getByRole("switch", { name: "Dark Mode" });

    expect(darkMode).toBeChecked();
    expect(document.documentElement).toHaveClass("dark");

    await user.click(darkMode);
    expect(darkMode).not.toBeChecked();
    expect(document.documentElement).toHaveClass("light");
    expect(localStorage.getItem("theme")).toBe("light");

    await user.click(screen.getByRole("button", { name: "Reset to Defaults" }));
    expect(darkMode).toBeChecked();
    expect(document.documentElement).toHaveClass("dark");
  });

  it("disables the settings that are not implemented, showing them off", async () => {
    const { user } = renderWithProviders(<Settings />, { role: "operator" });

    expect(screen.getByText(/Only the theme setting works in this prototype/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save Changes Coming soon" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Regenerate Coming soon" })).toBeDisabled();
    expect(screen.getByRole("slider", { name: "Detection Sensitivity" })).toHaveAttribute("data-disabled");

    await user.click(screen.getByRole("tab", { name: "System" }));
    for (const name of ["Automatic Updates", "Usage Telemetry"]) {
      const control = screen.getByRole("switch", { name });
      expect(control).toBeDisabled();
      expect(control).not.toBeChecked();
    }
    expect(screen.getByText(/demo values/)).toBeInTheDocument();
  });

  it("does not offer a password change, because sign-in is simulated", async () => {
    const { user } = renderWithProviders(<Settings />, { role: "operator" });
    await user.click(screen.getByRole("tab", { name: "Security" }));

    const current = screen.getByLabelText("Current password");
    const next = screen.getByLabelText("New password");
    expect(current).toHaveAttribute("autocomplete", "current-password");
    expect(next).toHaveAttribute("autocomplete", "new-password");
    expect(current).toBeDisabled();
    expect(next).toBeDisabled();
    expect(screen.getByRole("button", { name: "Update Not available" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Configure Coming soon" })).toBeDisabled();
    expect(screen.getByText(/there are no stored passwords/)).toBeInTheDocument();
  });
});
