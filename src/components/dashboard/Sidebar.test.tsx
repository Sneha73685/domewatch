import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { Sidebar } from "./Sidebar";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

const detectionToggle = () => screen.getByRole("button", { name: "Detection" });
// The list the toggle controls (found through aria-controls, so the wiring is tested too).
const detectionList = () => {
  const list = document.getElementById(detectionToggle().getAttribute("aria-controls") ?? "");
  expect(list).toHaveAttribute("aria-label", "Detection pages");
  return list as HTMLElement;
};

describe("Sidebar detection group", () => {
  it("groups the detection pages under one Detection section, in order, at their existing routes", () => {
    renderWithProviders(<Sidebar />, { route: "/detection", role: "operator" });

    const links = within(detectionList()).getAllByRole("link");
    expect(links.map(link => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Overview", "/detection"],
      ["Live Camera", "/camera-detection"],
      ["Image Detection", "/photo-detection"],
      ["Video Detection", "/video-detection"],
    ]);
  });

  it("no longer has the old fragmented entries", () => {
    renderWithProviders(<Sidebar />, { route: "/detection", role: "operator" });

    expect(screen.queryByText("Camera Detection")).not.toBeInTheDocument();
    expect(screen.queryByText("Media Detection")).not.toBeInTheDocument();
    expect(screen.queryByText("Photo Detection")).not.toBeInTheDocument();
  });

  it.each([
    ["/detection", "Overview"],
    ["/camera-detection", "Live Camera"],
    ["/photo-detection", "Image Detection"],
    ["/video-detection", "Video Detection"],
  ])("on %s it is expanded and marks %s as the current page", (route, label) => {
    renderWithProviders(<Sidebar />, { route, role: "operator" });

    expect(detectionToggle()).toHaveAttribute("aria-expanded", "true");
    expect(detectionList()).toBeVisible();
    const current = screen.getAllByRole("link").filter(link => link.getAttribute("aria-current") === "page");
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent(label);
  });

  it("is collapsed on other pages and expands and collapses from the keyboard", async () => {
    const { user } = renderWithProviders(<Sidebar />, { route: "/dashboard", role: "operator" });

    expect(detectionToggle()).toHaveAttribute("aria-expanded", "false");
    expect(detectionList()).not.toBeVisible();
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");

    detectionToggle().focus();
    await user.keyboard("{Enter}");
    expect(detectionToggle()).toHaveAttribute("aria-expanded", "true");
    expect(within(detectionList()).getByRole("link", { name: "Live Camera" })).toBeVisible();

    await user.keyboard(" ");
    expect(detectionToggle()).toHaveAttribute("aria-expanded", "false");
    expect(detectionList()).not.toBeVisible();
  });

  it("navigates to a detection page", async () => {
    const { user } = renderWithProviders(<Sidebar />, {
      route: "/detection",
      path: "/detection",
      role: "operator",
      routes: { "/camera-detection": <p>Camera page</p> },
    });

    await user.click(screen.getByRole("link", { name: "Live Camera" }));

    expect(screen.getByText("Camera page")).toBeInTheDocument();
  });
});

describe("Sidebar destinations", () => {
  it("links every operator entry to an existing route", () => {
    renderWithProviders(<Sidebar />, { route: "/dashboard", role: "operator" });

    const nav = within(screen.getByRole("navigation", { name: "Main navigation" }));
    const hrefs = nav.getAllByRole("link", { hidden: true }).map(link => link.getAttribute("href"));
    expect(hrefs).toEqual([
      "/dashboard",
      "/detection",
      "/camera-detection",
      "/photo-detection",
      "/video-detection",
      "/countermeasures",
      "/alerts",
      "/analytics",
      "/operators",
      "/settings",
    ]);
  });

  it("shows Countermeasures as operators-only for personnel", () => {
    renderWithProviders(<Sidebar />, { route: "/dashboard", role: "personnel" });

    expect(screen.getByRole("button", { name: "Countermeasures Operators only" })).toBeDisabled();
    expect(screen.queryByRole("link", { name: "Operators" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Settings" })).not.toBeInTheDocument();
  });
});
