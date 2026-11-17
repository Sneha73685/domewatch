import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider, useTheme } from "./ThemeProvider";

function ThemeProbe() {
  const { theme, setTheme } = useTheme();
  return (
    <button type="button" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>
      Current theme: {theme}
    </button>
  );
}

const root = () => document.documentElement;

describe("ThemeProvider", () => {
  it("applies and persists the dark default when nothing is stored", () => {
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);

    expect(screen.getByRole("button")).toHaveTextContent("Current theme: dark");
    expect(root()).toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("dark");
  });

  it("restores a stored light theme", () => {
    localStorage.setItem("theme", "light");
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);

    expect(root()).toHaveClass("light");
    expect(root()).not.toHaveClass("dark");
  });

  it("ignores an invalid stored value and uses the default", () => {
    localStorage.setItem("theme", "neon");
    render(<ThemeProvider defaultTheme="light"><ThemeProbe /></ThemeProvider>);

    expect(root()).toHaveClass("light");
    expect(root()).not.toHaveClass("neon");
    expect(localStorage.getItem("theme")).toBe("light");
  });

  it("switches theme, replacing the previous class and saving the choice", async () => {
    const user = userEvent.setup();
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);

    await user.click(screen.getByRole("button"));

    expect(screen.getByRole("button")).toHaveTextContent("Current theme: light");
    expect(root()).toHaveClass("light");
    expect(root()).not.toHaveClass("dark");
    expect(localStorage.getItem("theme")).toBe("light");
  });

  it("uses the default theme when storage cannot be read", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Storage blocked", "SecurityError");
    });

    render(<ThemeProvider defaultTheme="light"><ThemeProbe /></ThemeProvider>);

    expect(screen.getByRole("button")).toHaveTextContent("Current theme: light");
    expect(root()).toHaveClass("light");
  });

  it("still switches theme when storage cannot be written", async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });

    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    await user.click(screen.getByRole("button"));

    expect(screen.getByRole("button")).toHaveTextContent("Current theme: light");
    expect(root()).toHaveClass("light");
    expect(root()).not.toHaveClass("dark");
  });
});
