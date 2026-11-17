import { describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import {
  clearStoredUserRole,
  getStoredUserRole,
  setStoredUserRole,
  useUserRole,
} from "./use-user-role";

describe("getStoredUserRole", () => {
  it("defaults to operator when no role is stored", () => {
    expect(getStoredUserRole()).toBe("operator");
  });

  it("returns personnel when personnel is stored", () => {
    localStorage.setItem("userRole", "personnel");
    expect(getStoredUserRole()).toBe("personnel");
  });

  it("ignores unknown stored values instead of trusting them", () => {
    localStorage.setItem("userRole", "admin");
    expect(getStoredUserRole()).toBe("operator");
  });

  it("falls back to operator when storage access throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(getStoredUserRole()).toBe("operator");
  });
});

describe("setStoredUserRole / clearStoredUserRole", () => {
  it("persists and clears the role", () => {
    setStoredUserRole("personnel");
    expect(localStorage.getItem("userRole")).toBe("personnel");

    clearStoredUserRole();
    expect(localStorage.getItem("userRole")).toBeNull();
    expect(getStoredUserRole()).toBe("operator");
  });

  it("does not throw when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(() => setStoredUserRole("operator")).not.toThrow();
    expect(() => clearStoredUserRole()).not.toThrow();
  });
});

describe("useUserRole", () => {
  it("reads the stored role for the component", () => {
    localStorage.setItem("userRole", "personnel");
    const { result } = renderHook(() => useUserRole());
    expect(result.current).toBe("personnel");
  });
});
