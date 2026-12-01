import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";

// These tests exercise the UI over the in-memory mock store. No countermeasure
// hardware exists; the page is a simulation and must say so.

type RenderFn = typeof import("@/test/render").renderWithProviders;
let renderWithProviders: RenderFn;
let Countermeasures: typeof import("./Countermeasures").default;

// The mock store is module-level state: load fresh modules for every test.
async function loadModules() {
  vi.resetModules();
  ({ renderWithProviders } = await import("@/test/render"));
  ({ default: Countermeasures } = await import("./Countermeasures"));
}

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

describe("Countermeasures (operator)", () => {
  beforeEach(loadModules);

  it("loads countermeasures from the data store without an error (regression)", async () => {
    renderWithProviders(<Countermeasures />, { role: "operator" });

    expect(await screen.findByText("Drone Jamming")).toBeInTheDocument();
    expect(screen.getByText("Geofencing")).toBeInTheDocument();
    expect(screen.getByText("Aerial Interception")).toBeInTheDocument();
    // Only the stored record for Drone Jamming has a lastActivated timestamp.
    expect(screen.getAllByText(/Last updated:/)).toHaveLength(1);
    expect(screen.queryByText("Failed to load countermeasures")).not.toBeInTheDocument();
  });

  it("uses the shared layout, with a mobile navigation menu like the other pages", async () => {
    const { user } = renderWithProviders(<Countermeasures />, { role: "operator", route: "/countermeasures" });
    await screen.findByText("Drone Jamming");

    await user.click(screen.getByRole("button", { name: "Open navigation menu" }));
    const dialog = await screen.findByRole("dialog", { name: "Navigation menu" });
    expect(within(dialog).getByRole("link", { name: "Countermeasures" })).toHaveAttribute("aria-current", "page");
  });

  it("labels the page as a simulation", async () => {
    renderWithProviders(<Countermeasures />, { role: "operator" });
    expect(await screen.findByText("Simulation • No hardware connected")).toBeInTheDocument();
  });

  it("toggles a countermeasure and reports that it is simulated", async () => {
    const { user } = renderWithProviders(<Countermeasures />, { role: "operator" });
    await screen.findByText("Drone Jamming");

    // Drone Jamming is the only active measure initially.
    await user.click(screen.getByRole("button", { name: "Deactivate" }));

    expect(screen.queryByRole("button", { name: "Deactivate" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Activate" })).toHaveLength(3);
    expect(await screen.findByText("Drone Jamming Deactivated")).toBeInTheDocument();
    expect(screen.getByText("Simulation only: no countermeasure hardware is connected")).toBeInTheDocument();
  });

  it("activates and deactivates all countermeasures", async () => {
    const { user } = renderWithProviders(<Countermeasures />, { role: "operator" });
    await screen.findByText("Drone Jamming");

    await user.click(screen.getByRole("button", { name: /Activate All/ }));
    expect(screen.getAllByRole("button", { name: "Deactivate" })).toHaveLength(3);
    expect(await screen.findByText("All Countermeasures Activated")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Deactivate All/ }));
    expect(screen.getAllByRole("button", { name: "Activate" })).toHaveLength(3);
  });

  it("keeps changes in the store when the page is opened again", async () => {
    const first = renderWithProviders(<Countermeasures />, { role: "operator" });
    await screen.findByText("Drone Jamming");
    // Activate Geofencing (the first inactive measure).
    await first.user.click(screen.getAllByRole("button", { name: "Activate" })[0]);
    first.unmount();

    renderWithProviders(<Countermeasures />, { role: "operator" });
    await screen.findByText("Drone Jamming");
    expect(screen.getAllByRole("button", { name: "Deactivate" })).toHaveLength(2);
  });
});

describe("Countermeasures (personnel)", () => {
  beforeEach(loadModules);

  it("is view-only: every control is disabled", async () => {
    renderWithProviders(<Countermeasures />, { role: "personnel" });
    await screen.findByText("Drone Jamming");

    expect(screen.getByText("View-only • Simulation")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Activate All/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Deactivate All/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Deactivate" })).toBeDisabled();
    for (const button of screen.getAllByRole("button", { name: "Activate" })) {
      expect(button).toBeDisabled();
    }
  });
});

describe("Countermeasures when the data store is unavailable", () => {
  beforeEach(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.resetModules();
    vi.doMock("@/lib/mongodb", async (importOriginal) => ({
      ...(await importOriginal<typeof import("@/lib/mongodb")>()),
      connectToDatabase: vi.fn().mockRejectedValue(new Error("store offline")),
    }));
    ({ renderWithProviders } = await import("@/test/render"));
    ({ default: Countermeasures } = await import("./Countermeasures"));
  });

  afterEach(() => {
    vi.doUnmock("@/lib/mongodb");
  });

  it("falls back to default data and notifies the user exactly once", async () => {
    renderWithProviders(<Countermeasures />, { role: "operator" });

    expect(await screen.findByText("Demo data store unavailable")).toBeInTheDocument();
    expect(screen.getByText("Using fallback data instead")).toBeInTheDocument();
    expect(screen.getByText("Drone Jamming")).toBeInTheDocument();

    // Previously the error toast was raised during render, on every re-render.
    await waitFor(() => {
      expect(screen.getAllByText("Demo data store unavailable")).toHaveLength(1);
    });
  });
});
