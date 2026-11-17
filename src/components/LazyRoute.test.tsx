import { afterEach, describe, expect, it, vi } from "vitest";
import { lazy } from "react";
import { render, screen } from "@testing-library/react";
import { LazyRoute } from "./LazyRoute";

const preventDefault = (event: Event) => event.preventDefault();

afterEach(() => {
  window.removeEventListener("error", preventDefault);
});

describe("LazyRoute", () => {
  it("shows an accessible loading indicator while the page code downloads", () => {
    const NeverLoads = lazy(() => new Promise<{ default: () => null }>(() => {}));
    render(<LazyRoute><NeverLoads /></LazyRoute>);

    expect(screen.getByRole("status")).toHaveTextContent("Loading page…");
  });

  it("renders the page once it has loaded", async () => {
    const Page = lazy(async () => ({ default: () => <h1>Loaded page</h1> }));
    render(<LazyRoute><Page /></LazyRoute>);

    expect(await screen.findByRole("heading", { name: "Loaded page" })).toBeInTheDocument();
  });

  it("offers a reload instead of a blank screen when the page fails to load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // React reports errors caught by a boundary via the window "error" event;
    // handle it so jsdom does not print this expected failure.
    window.addEventListener("error", preventDefault);
    const Broken = lazy(() => Promise.reject(new Error("Failed to fetch dynamically imported module")));
    render(<LazyRoute><Broken /></LazyRoute>);

    expect(await screen.findByRole("alert")).toHaveTextContent("This page could not be loaded.");
    expect(screen.getByRole("button", { name: "Reload page" })).toBeInTheDocument();
  });
});
