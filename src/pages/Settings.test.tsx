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

  it("toggles a setting locally", async () => {
    const { user } = renderWithProviders(<Settings />, { role: "operator" });
    const darkMode = screen.getByRole("switch", { name: "Dark Mode" });

    expect(darkMode).toBeChecked();
    await user.click(darkMode);
    expect(darkMode).not.toBeChecked();
  });

  it("explains that settings are not persisted", async () => {
    const { user } = renderWithProviders(<Settings />, { role: "operator" });

    await user.click(screen.getByRole("button", { name: /Save Changes/ }));

    expect(await screen.findByText("Settings not saved")).toBeInTheDocument();
    expect(screen.queryByText("Settings saved successfully")).not.toBeInTheDocument();
  });

  it("submits the password form with Enter and states that passwords are not stored", async () => {
    const { user } = renderWithProviders(<Settings />, { role: "operator" });
    await user.click(screen.getByRole("tab", { name: "Security" }));

    const current = screen.getByLabelText("Current password");
    const next = screen.getByLabelText("New password");
    expect(current).toHaveAttribute("autocomplete", "current-password");
    expect(next).toHaveAttribute("autocomplete", "new-password");
    expect(current.closest("form")).not.toBeNull();

    await user.type(next, "new-secret{Enter}");

    expect(await screen.findByText("Password not changed")).toBeInTheDocument();
  });
});
