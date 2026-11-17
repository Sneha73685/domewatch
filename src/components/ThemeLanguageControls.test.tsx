import { afterEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import i18n from "@/i18n/config";
import { renderWithProviders } from "@/test/render";
import { ThemeLanguageControls } from "./ThemeLanguageControls";

afterEach(async () => {
  await i18n.changeLanguage("en");
});

describe("ThemeLanguageControls", () => {
  it("toggles between dark and light themes and remembers the choice", async () => {
    const { user } = renderWithProviders(<ThemeLanguageControls />);

    await user.click(screen.getByRole("button", { name: "Switch to light theme" }));

    expect(document.documentElement).toHaveClass("light");
    expect(localStorage.getItem("theme")).toBe("light");

    await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));

    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("changes the UI language from the language menu", async () => {
    const { user } = renderWithProviders(<ThemeLanguageControls />);

    await user.click(screen.getByRole("button", { name: "Change language" }));
    const marathi = await screen.findByRole("menuitem", { name: "मराठी" });
    expect(marathi).toHaveAttribute("lang", "mr");

    await user.click(marathi);

    expect(i18n.language).toBe("mr");
    expect(i18n.t("app.title")).toBe("डोमवॉच");
    expect(localStorage.getItem("language")).toBe("mr");
  });

  it("is operable from the keyboard", async () => {
    const { user } = renderWithProviders(<ThemeLanguageControls />);

    await user.tab();
    expect(screen.getByRole("button", { name: "Switch to light theme" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(document.documentElement).toHaveClass("light");

    await user.tab();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("menuitem", { name: "हिंदी" }));
    expect(i18n.language).toBe("hi");
  });
});
