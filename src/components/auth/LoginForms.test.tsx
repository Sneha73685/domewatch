import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import { OperatorLoginForm } from "./OperatorLoginForm";
import { PersonnelLoginForm } from "./PersonnelLoginForm";
import Login from "@/pages/Login";

// Sign-in is simulated in this prototype: any values are accepted after a 1.5 s delay.
beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

const timerAwareUser = { advanceTimers: vi.advanceTimersByTime };

describe("OperatorLoginForm", () => {
  it("exposes labelled inputs with the right autocomplete hints", () => {
    renderWithProviders(<OperatorLoginForm onLoginSuccess={vi.fn()} />);

    expect(screen.getByRole("textbox", { name: "Operator ID" })).toHaveAttribute("autocomplete", "username");
    expect(screen.getByLabelText("Password")).toHaveAttribute("autocomplete", "current-password");
    expect(screen.getByRole("textbox", { name: "Security token" })).toHaveAttribute("autocomplete", "one-time-code");
  });

  it("signs in after the simulated delay, stores the operator role and confirms", async () => {
    const onLoginSuccess = vi.fn();
    const { user } = renderWithProviders(<OperatorLoginForm onLoginSuccess={onLoginSuccess} />, {
      userOptions: timerAwareUser,
    });

    await user.type(screen.getByRole("textbox", { name: "Operator ID" }), "op-7");
    await user.type(screen.getByLabelText("Password"), "anything");
    await user.type(screen.getByRole("textbox", { name: "Security token" }), "123456");
    await user.click(screen.getByRole("button", { name: "Command Center Access" }));

    expect(screen.getByRole("button", { name: "Authenticating..." })).toBeDisabled();
    expect(onLoginSuccess).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(1500));

    expect(onLoginSuccess).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("userRole")).toBe("operator");
    expect(await screen.findByText("Operator login successful")).toBeInTheDocument();
  });

  it("states that credentials are not verified", () => {
    renderWithProviders(<OperatorLoginForm onLoginSuccess={vi.fn()} />);
    expect(screen.getByText(/any values are accepted/i)).toBeInTheDocument();
    expect(screen.queryByText(/logged and monitored/i)).not.toBeInTheDocument();
  });
});

describe("PersonnelLoginForm", () => {
  it("signs in and stores the personnel role", async () => {
    const onLoginSuccess = vi.fn();
    const { user } = renderWithProviders(<PersonnelLoginForm onLoginSuccess={onLoginSuccess} />, {
      userOptions: timerAwareUser,
    });

    await user.type(screen.getByRole("textbox", { name: "Username" }), "analyst");
    await user.type(screen.getByLabelText("Password"), "anything");
    await user.type(screen.getByRole("textbox", { name: "Department code" }), "D-12");
    await user.click(screen.getByRole("button", { name: "Access System" }));
    await act(() => vi.advanceTimersByTimeAsync(1500));

    expect(onLoginSuccess).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("userRole")).toBe("personnel");
    expect(await screen.findByText("Personnel login successful")).toBeInTheDocument();
  });
});

describe("Login page", () => {
  it("opens the tab requested by ?type=personnel", () => {
    renderWithProviders(<Login />, { route: "/login?type=personnel", path: "/login" });

    expect(screen.getByRole("tab", { name: "Authorized Personnel" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Personnel Login")).toBeInTheDocument();
  });

  it("defaults to the operator tab and does not claim an encrypted connection", () => {
    renderWithProviders(<Login />, { route: "/login", path: "/login" });

    expect(screen.getByRole("tab", { name: "Operator" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Prototype • Demo sign-in")).toBeInTheDocument();
    expect(screen.queryByText(/256-bit encrypted/i)).not.toBeInTheDocument();
  });

  it("navigates to the dashboard after signing in", async () => {
    const { user } = renderWithProviders(<Login />, {
      route: "/login",
      path: "/login",
      routes: { "/dashboard": <p>Dashboard page</p> },
      userOptions: timerAwareUser,
    });

    await user.type(screen.getByRole("textbox", { name: "Operator ID" }), "op-7");
    await user.type(screen.getByLabelText("Password"), "anything");
    await user.type(screen.getByRole("textbox", { name: "Security token" }), "1");
    await user.click(screen.getByRole("button", { name: "Command Center Access" }));
    await act(() => vi.advanceTimersByTimeAsync(1500));

    expect(screen.getByText("Dashboard page")).toBeInTheDocument();
  });
});
