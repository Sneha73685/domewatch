import { useState } from "react";

// The role chosen on the (simulated) login screen. It only controls which UI is
// shown; it is stored client-side and is NOT an access-control mechanism.
export type UserRole = "operator" | "personnel";

const STORAGE_KEY = "userRole";

export function getStoredUserRole(): UserRole {
  try {
    return localStorage.getItem(STORAGE_KEY) === "personnel" ? "personnel" : "operator";
  } catch {
    return "operator";
  }
}

export function setStoredUserRole(role: UserRole): void {
  try {
    localStorage.setItem(STORAGE_KEY, role);
  } catch {
    // Storage unavailable (e.g. blocked); the UI falls back to the operator view.
  }
}

export function clearStoredUserRole(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear.
  }
}

/** Current role for this page view. Defaults to "operator", as before. */
export function useUserRole(): UserRole {
  const [role] = useState(getStoredUserRole);
  return role;
}
