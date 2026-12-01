import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

// App uses BrowserRouter, so tests set the URL before rendering. Each test loads a
// fresh App module so the lazily loaded Analytics page is fetched again.
async function renderAppAt(path: string) {
  window.history.pushState({}, "", path);
  vi.resetModules();
  const { default: App } = await import("./App");
  return render(<App />);
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  window.history.pushState({}, "", "/");
});

describe("App routing", () => {
  it("loads the Analytics page on demand, showing a loading state first", async () => {
    await renderAppAt("/analytics");

    expect(screen.getByRole("status")).toHaveTextContent("Loading page…");
    expect(await screen.findByRole("heading", { name: "Analytics Dashboard" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("renders eagerly loaded pages without a loading state", async () => {
    await renderAppAt("/login");

    expect(screen.getByText("Operator Login")).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it.each([
    ["/detection", "Overview"],
    ["/camera-detection", "Live Camera"],
    ["/photo-detection", "Image Detection"],
    ["/video-detection", "Video Detection"],
  ])("keeps the existing %s route, inside the app layout with %s selected", async (path, label) => {
    await renderAppAt(path);

    const link = await screen.findByRole("link", { name: label });
    expect(link).toHaveAttribute("href", path);
    expect(link).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: "Detection" })).toHaveAttribute("aria-expanded", "true");
  });

  it("shows the not-found page for unknown routes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await renderAppAt("/does-not-exist");

    expect(screen.getByText("404")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Return to Home" })).toHaveAttribute("href", "/");
  });

  it("still works when browser storage is unavailable", async () => {
    const blocked = () => {
      throw new DOMException("Storage blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);

    await renderAppAt("/dashboard");

    // Theme, role and language all fall back to their defaults.
    expect(screen.getByText("Command Center")).toBeInTheDocument();
    expect(document.documentElement).toHaveClass("dark");
  });
});
