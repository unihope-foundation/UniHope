import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  createInitialFooterTriggerState,
  FOOTER_ADMIN_CLICK_THRESHOLD,
  FOOTER_ADMIN_WINDOW_MS,
  hasPendingClerkMfaTask,
  registerFooterLogoClick,
  resetExpiredFooterTrigger,
} from "../../lib/footerAdminTrigger.ts";

describe("Hidden Admin Footer Trigger & Clerk MFA Enforcement", () => {
  const footerSource = fs.readFileSync(
    path.resolve("components/Footer.tsx"),
    "utf8",
  );
  const navbarSource = fs.readFileSync(
    path.resolve("components/Navbar.tsx"),
    "utf8",
  );
  const guardSource = fs.readFileSync(
    path.resolve("app/admin/AdminAuthGuard.tsx"),
    "utf8",
  );
  const proxySource = fs.readFileSync(path.resolve("proxy.ts"), "utf8");
  const layoutSource = fs.readFileSync(path.resolve("app/layout.tsx"), "utf8");

  it("1. Footer logo clicked once does not reveal Admin entry", () => {
    let state = createInitialFooterTriggerState();
    state = registerFooterLogoClick(state, 1000);
    assert.equal(state.clicks, 1);
    assert.equal(state.revealed, false);
  });

  it("2. Footer logo clicked 3 or 4 times does not reveal Admin entry", () => {
    let state = createInitialFooterTriggerState();
    state = registerFooterLogoClick(state, 1000);
    state = registerFooterLogoClick(state, 1400);
    state = registerFooterLogoClick(state, 1800);
    assert.equal(state.clicks, 3);
    assert.equal(state.revealed, false);

    state = registerFooterLogoClick(state, 2200);
    assert.equal(state.clicks, 4);
    assert.equal(state.revealed, false);
  });

  it("3. Footer logo clicked 5 times within 3 seconds reveals Admin entry", () => {
    let state = createInitialFooterTriggerState();
    for (let i = 0; i < FOOTER_ADMIN_CLICK_THRESHOLD; i++) {
      state = registerFooterLogoClick(state, 1000 + i * 500);
    }
    assert.equal(state.revealed, true);
  });

  it("4. 5 clicks spread beyond 3 seconds resets window and does not reveal Admin entry", () => {
    let state = createInitialFooterTriggerState();
    state = registerFooterLogoClick(state, 1000);
    state = registerFooterLogoClick(state, 1500);
    state = registerFooterLogoClick(state, 2000);
    state = registerFooterLogoClick(state, 2500);
    // 5th click happens after the 3000ms window from first click (1000 + 3000 = 4000)
    state = registerFooterLogoClick(state, 1000 + FOOTER_ADMIN_WINDOW_MS + 100);
    assert.equal(state.revealed, false);
    assert.equal(state.clicks, 1);

    // Expiring timer also resets pending count
    const expired = resetExpiredFooterTrigger(
      state,
      1000 + FOOTER_ADMIN_WINDOW_MS + 100 + FOOTER_ADMIN_WINDOW_MS + 50,
    );
    assert.equal(expired.clicks, 0);
    assert.equal(expired.windowStartMs, null);
    assert.equal(expired.revealed, false);
  });

  it("5. No public Admin link in Navbar or normal Footer content", () => {
    assert.equal(
      navbarSource.includes('href="/admin"') ||
        navbarSource.includes('href: "/admin"'),
      false,
    );
    assert.equal(footerSource.includes("adminTrigger.revealed &&"), true);
    assert.equal(footerSource.includes("Admin Sign In"), true);
    // Logo preserves normal homepage navigation (with CRLF/LF tolerance)
    assert.match(footerSource, /<Link\s+href="\/"/);
  });

  it("6. Direct /admin access without signing in still requires Clerk sign-in", () => {
    assert.equal(proxySource.includes('req.nextUrl.pathname.startsWith("/admin")'), true);
    assert.equal(proxySource.includes("await auth.protect()"), true);
    assert.equal(guardSource.includes('router.replace("/sign-in?redirect_url=/admin")'), true);
  });

  it("7. Authorized Admin without completed MFA is blocked and prompted with TaskSetupMFA", () => {
    assert.equal(
      hasPendingClerkMfaTask({
        status: "pending",
        currentTask: { key: "setup-mfa" },
      }),
      true,
    );
    assert.equal(
      hasPendingClerkMfaTask({
        status: "pending",
        currentTask: null,
      }),
      true,
    );
    assert.equal(guardSource.includes("hasPendingClerkMfaTask(session)"), true);
    assert.equal(guardSource.includes("<TaskSetupMFA redirectUrlComplete=\"/admin\" />"), true);
    assert.equal(layoutSource.includes('taskUrls={{ "setup-mfa": "/sign-in/tasks/setup-mfa" }}'), true);
  });

  it("8. Authorized Admin with completed MFA passes MFA task check and still hits RBAC", () => {
    assert.equal(
      hasPendingClerkMfaTask({
        status: "active",
        currentTask: null,
      }),
      false,
    );
    assert.equal(guardSource.includes("api.admin.getMyAdminAccess"), true);
    assert.equal(guardSource.includes("Access Denied"), true);
  });
});
