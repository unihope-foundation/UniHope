import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { checkRateLimit } from "../../lib/rate-limit.ts";

describe("QA Findings Fixes — Rate Limiting, Dev Diagnostic Guard, Cleanup & SEO", () => {
  it("ISSUE-02: checkRateLimit allows requests within limit and rejects above limit", async () => {
    const reqA = new Request("http://localhost/api/test", {
      headers: { "x-forwarded-for": "203.0.113.10" },
    });
    const reqB = new Request("http://localhost/api/test", {
      headers: { "x-forwarded-for": "203.0.113.11" },
    });

    const first = await checkRateLimit(reqA, "qa-test-rl", 2, 60);
    assert.equal(first.allowed, true);
    assert.equal(first.remaining, 1);

    const second = await checkRateLimit(reqA, "qa-test-rl", 2, 60);
    assert.equal(second.allowed, true);
    assert.equal(second.remaining, 0);

    const third = await checkRateLimit(reqA, "qa-test-rl", 2, 60);
    assert.equal(third.allowed, false);
    assert.equal(third.remaining, 0);

    // Different IP remains allowed
    const otherIp = await checkRateLimit(reqB, "qa-test-rl", 2, 60);
    assert.equal(otherIp.allowed, true);
  });

  it("ISSUE-02: bank-pledge and partnership-enquiry routes enforce checkRateLimit with 429", () => {
    const bankPledgeSource = fs.readFileSync(
      path.resolve("app/api/donations/bank-pledge/route.ts"),
      "utf8",
    );
    const enquirySource = fs.readFileSync(
      path.resolve("app/api/partnership-enquiry/route.ts"),
      "utf8",
    );

    assert.match(bankPledgeSource, /checkRateLimit\(\s*request,\s*"bank-pledge"/);
    assert.equal(bankPledgeSource.includes("status: 429"), true);
    assert.match(enquirySource, /checkRateLimit\(\s*request,\s*"partnership-enquiry"/);
    assert.equal(enquirySource.includes("status: 429"), true);
  });

  it("ISSUE-03: dev-auth-check returns notFound outside development and authTest requires requireAdmin", () => {
    const devPageSource = fs.readFileSync(
      path.resolve("app/dev-auth-check/page.tsx"),
      "utf8",
    );
    const authTestSource = fs.readFileSync(
      path.resolve("convex/authTest.ts"),
      "utf8",
    );

    assert.equal(devPageSource.includes('process.env.NODE_ENV !== "development"'), true);
    assert.equal(devPageSource.includes("notFound()"), true);
    assert.equal(authTestSource.includes("requireAdmin(ctx"), true);
  });

  it("ISSUE-04: obsolete PaymentAttemptsView.tsx is removed", () => {
    assert.equal(
      fs.existsSync(path.resolve("components/admin/PaymentAttemptsView.tsx")),
      false,
    );
  });

  it("ISSUE-05: sitemap includes /gallery and robots disallows /admin, /api, /dev-auth-check", () => {
    const sitemapSource = fs.readFileSync(path.resolve("app/sitemap.ts"), "utf8");
    const robotsSource = fs.readFileSync(path.resolve("app/robots.ts"), "utf8");

    assert.equal(sitemapSource.includes('"/gallery"'), true);
    assert.equal(robotsSource.includes('"/admin"'), true);
    assert.equal(robotsSource.includes('"/api"'), true);
    assert.equal(robotsSource.includes('"/dev-auth-check"'), true);
  });
});
