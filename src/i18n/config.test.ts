import { afterEach, describe, expect, it, vi } from "vitest";
import i18n, { getStoredLanguage, isSupportedLanguage } from "./config";

const languages = ["en", "hi", "mr"] as const;
const keysOf = (lng: string) =>
  Object.keys(i18n.getResourceBundle(lng, "translation") as Record<string, string>).sort();

afterEach(async () => {
  await i18n.changeLanguage("en");
});

describe("i18n configuration", () => {
  it("starts in English", () => {
    expect(i18n.language).toBe("en");
    expect(i18n.t("app.title")).toBe("DomeWatch");
  });

  it("defines the same keys for every language", () => {
    const english = keysOf("en");
    expect(english.length).toBeGreaterThan(0);
    for (const lng of languages) {
      expect(keysOf(lng)).toEqual(english);
    }
  });

  it("has a non-empty value for every key in every language", () => {
    for (const lng of languages) {
      const bundle = i18n.getResourceBundle(lng, "translation") as Record<string, string>;
      for (const [key, value] of Object.entries(bundle)) {
        expect(value.trim(), `${lng}:${key}`).not.toBe("");
      }
    }
  });

  it("translates after switching language", async () => {
    await i18n.changeLanguage("hi");
    expect(i18n.t("app.title")).toBe("डोमवॉच");

    await i18n.changeLanguage("mr");
    expect(i18n.t("theme.light")).toBe("लाईट");
  });

  it("shows language names in their own script regardless of the current language", async () => {
    await i18n.changeLanguage("mr");
    expect(i18n.t("language.english")).toBe("English");
    expect(i18n.t("language.hindi")).toBe("हिंदी");
  });

  it("falls back to English for an unsupported language", async () => {
    await i18n.changeLanguage("fr");
    expect(i18n.t("app.subtitle")).toBe("Securing the skies, one drone at a time");
  });
});

describe("language persistence", () => {
  it("saves the chosen language for the next visit", async () => {
    await i18n.changeLanguage("mr");
    expect(localStorage.getItem("language")).toBe("mr");
  });

  it("does not save unsupported languages", async () => {
    localStorage.clear();
    await i18n.changeLanguage("fr");
    expect(localStorage.getItem("language")).toBeNull();
  });

  it("restores a stored supported language", () => {
    localStorage.setItem("language", "hi");
    expect(getStoredLanguage()).toBe("hi");
  });

  it("ignores unsupported or unreadable stored values", () => {
    localStorage.setItem("language", "fr");
    expect(getStoredLanguage()).toBe("en");

    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(getStoredLanguage()).toBe("en");
  });

  it("recognises only the supported language codes", () => {
    expect(["en", "hi", "mr"].every(isSupportedLanguage)).toBe(true);
    expect(isSupportedLanguage("fr")).toBe(false);
    expect(isSupportedLanguage(null)).toBe(false);
  });
});
