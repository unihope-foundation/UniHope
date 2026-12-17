export const FOOTER_ADMIN_CLICK_THRESHOLD = 5;
export const FOOTER_ADMIN_WINDOW_MS = 3000;

export interface FooterAdminTriggerState {
  clicks: number;
  windowStartMs: number | null;
  revealed: boolean;
}

export function createInitialFooterTriggerState(): FooterAdminTriggerState {
  return {
    clicks: 0,
    windowStartMs: null,
    revealed: false,
  };
}

/**
 * Tracks rapid clicks on the footer logo.
 * Reveals the discreet Admin Sign In link only when 5 clicks occur
 * within a 3-second window. Resets the counter when the window expires.
 */
export function registerFooterLogoClick(
  state: FooterAdminTriggerState,
  nowMs: number = Date.now(),
): FooterAdminTriggerState {
  if (state.revealed) {
    return state;
  }

  const isWithinWindow =
    state.windowStartMs !== null &&
    nowMs - state.windowStartMs <= FOOTER_ADMIN_WINDOW_MS;

  const nextClicks = isWithinWindow ? state.clicks + 1 : 1;
  const nextWindowStartMs = isWithinWindow ? state.windowStartMs : nowMs;
  const revealed = nextClicks >= FOOTER_ADMIN_CLICK_THRESHOLD;

  return {
    clicks: revealed ? 0 : nextClicks,
    windowStartMs: revealed ? null : nextWindowStartMs,
    revealed,
  };
}

export function resetExpiredFooterTrigger(
  state: FooterAdminTriggerState,
  nowMs: number = Date.now(),
): FooterAdminTriggerState {
  if (
    state.revealed ||
    state.windowStartMs === null ||
    nowMs - state.windowStartMs <= FOOTER_ADMIN_WINDOW_MS
  ) {
    return state;
  }
  return createInitialFooterTriggerState();
}

export interface ClerkSessionLike {
  status?: string | null;
  currentTask?: { key?: string | null } | null;
}

/**
 * Returns true when Clerk has a pending session task (such as required MFA setup)
 * so the user is not treated as fully authenticated for Admin access.
 */
export function hasPendingClerkMfaTask(
  session: ClerkSessionLike | null | undefined,
): boolean {
  if (!session) return false;
  if (session.currentTask?.key === "setup-mfa") return true;
  if (session.status === "pending") return true;
  return false;
}
