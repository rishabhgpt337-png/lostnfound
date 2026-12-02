/**
 * End-to-end verification against a running production build.
 *
 *   npm run build && npm start
 *   npm run e2e
 *
 * Drives real Edge/Chromium browsers through registration, image upload,
 * moderation, claims, recovery, permissions, and responsive screenshots.
 */
import { chromium } from "playwright-core";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BASE = process.env.E2E_BASE_URL || "http://localhost:3000";
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(ROOT, "..", "screenshots");
const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL || process.env.SEED_ADMIN_EMAIL || "admin@campus.edu",
  password: process.env.E2E_ADMIN_PASSWORD || process.env.SEED_ADMIN_PASSWORD || "Registry@2026",
};
const CLAIMANT = { email: "ananya@college.edu", password: "Student@2026" };
const STAMP = Date.now();
const STUDENT = {
  email: `e2e.${STAMP}@college.edu`,
  password: "Student@2026",
  name: "Test Student",
  department: "BSc IT — First year",
};
const TITLE = `E2E blue umbrella ${STAMP}`;
const REPORT_PATH = `/report/found`;

let failures = 0;
const results = [];

function check(name, condition, detail = "") {
  results.push({ name, ok: Boolean(condition), detail });
  if (condition) {
    console.log(`  ✓ ${name}`);
  } else {
    failures += 1;
    console.error(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
}

async function login(page, { email, password }, next = "/dashboard") {
  await page.goto(`${BASE}/login?next=${encodeURIComponent(next)}`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("College email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForLoadState("networkidle");
}

async function logout(page) {
  await page.goto(`${BASE}/dashboard`, { waitUntil: "domcontentloaded" });
  const button = page.getByRole("button", { name: "Sign out" });
  if (await button.count()) {
    await button.first().click();
    await page.waitForLoadState("networkidle");
  } else {
    await page.context().clearCookies();
  }
}

function tinyPng() {
  return Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAJUlEQVR4nO3BAQ0AAADCoPdPbQ43oAAAAAAAAAAAAAAAAAAAvBsYAAABJf8W5QAAAABJRU5ErkJggg==",
    "base64",
  );
}

async function main() {
  await fs.mkdir(SHOTS, { recursive: true });
  const imagePath = path.join(SHOTS, "fixture-upload.png");
  await fs.writeFile(imagePath, tinyPng());

  const browser = await chromium
    .launch({ channel: "msedge", headless: true })
    .catch(() =>
      chromium.launch({
        executablePath: "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        headless: true,
      }),
    );

  try {
    await run(browser, imagePath);
  } finally {
    await browser.close().catch(() => {});
  }
}

async function run(browser, imagePath) {

  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await desktop.newPage();
  page.setDefaultTimeout(15000);

  console.log("\n[1] Public pages and protected routes");
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  check("Home page renders", (await page.getByRole("heading", { level: 1 }).innerText()).includes("Lost something"));
  check("Home page surfaces live reports", (await page.locator(".item-card, .notice-item").count()) > 0);
  await shot(page, "01-home-desktop");

  await page.goto(`${BASE}/items`, { waitUntil: "networkidle" });
  check("Browse page lists items", (await page.locator(".item-card").count()) >= 3);
  await shot(page, "02-browse-desktop");

  await page.goto(`${BASE}/items?tab=Found&category=Electronics`, { waitUntil: "networkidle" });
  check("Filter query applies", page.url().includes("tab=Found"));

  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  check("Protected admin route redirects to login", page.url().includes("/login?next=%2Fadmin"), page.url());
  check("Login page carries return path", await page.getByRole("heading", { name: "Welcome back" }).isVisible());

  await page.goto(`${BASE}/dashboard`, { waitUntil: "networkidle" });
  check("Protected dashboard redirects to login", page.url().includes("/login"));

  console.log("\n[2] Registration and report submission");
  await page.goto(`${BASE}/register`, { waitUntil: "networkidle" });
  await shot(page, "03-register-desktop");
  await page.getByLabel("Full name").fill(STUDENT.name);
  await page.getByLabel("College email").fill(STUDENT.email);
  await page.getByLabel("Course / department").fill(STUDENT.department);
  await page.getByLabel("Password", { exact: true }).fill(STUDENT.password);
  await page.getByLabel("Confirm password").fill(STUDENT.password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/dashboard", { timeout: 20000 });
  check("Registration signs the student in", page.url().endsWith("/dashboard"));
  await shot(page, "04-dashboard-desktop");

  await page.goto(`${BASE}${REPORT_PATH}`, { waitUntil: "networkidle" });
  await shot(page, "05-report-form-desktop");
  await page.getByLabel("Item name").fill(TITLE);
  await page.getByLabel("Category").selectOption("Wallets & Bags");
  const today = new Date().toISOString().slice(0, 10);
  await page.getByLabel("Date found").fill(today);
  await page.getByLabel("Where did you find it?").fill("E2E test bench, main corridor");
  await page
    .getByLabel("Description")
    .fill("A blue compact umbrella with a wooden handle, found on the bench outside the library during the E2E run.");
  await page.getByLabel("Detail held back (optional)").fill("The handle has a small scratch near the base");
  await page.getByLabel("Photo (optional, up to 4 MB)").setInputFiles(imagePath);
  check("Photo preview appears", await page.locator(".preview img").isVisible());
  await page.getByRole("checkbox", { name: /This report is accurate/ }).check();
  await page.getByRole("button", { name: /Post found report/ }).click();
  let retriedDuplicate = false;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (page.url().includes("/items/")) break;
    const warned = await page
      .getByText("Similar reports already exist.")
      .isVisible()
      .catch(() => false);
    if (warned && !retriedDuplicate) {
      retriedDuplicate = true;
      // A previous run left a similar listing behind — acknowledge it and resend with the photo.
      await page.getByRole("checkbox", { name: /This is a different item/ }).check();
      await page.getByLabel("Photo (optional, up to 4 MB)").setInputFiles(imagePath);
      await page.getByRole("button", { name: /Post found report/ }).click();
    }
    await page.waitForTimeout(500);
  }
  if (!page.url().includes("/items/")) {
    console.error("Submission stalled on:", page.url());
    console.error((await page.locator("body").innerText()).slice(0, 1200));
  }
  await page.waitForURL("**/items/**", { timeout: 20000 });
  const itemUrl = page.url().split("?")[0];
  const itemId = itemUrl.split("/").pop();
  check("Report is created and opens its page", Boolean(itemId));
  check("Pending state is explained to the owner", await page.getByText("Report received.").isVisible());
  check("Uploaded photo is served", (await page.locator(".detail-media img").count()) === 1);

  console.log("\n[3] Moderation gate");
  await page.goto(`${BASE}/items?q=${encodeURIComponent(TITLE)}`, { waitUntil: "networkidle" });
  check("Pending report is hidden from public gallery", (await page.locator(".item-card").count()) === 0);

  await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
  check("Student is bounced from admin panel", page.url().includes("/dashboard"), page.url());
  check("Student sees an access error", await page.getByText("restricted to authorised staff").isVisible());

  await logout(page);

  console.log("\n[4] Admin moderation");
  await login(page, ADMIN, "/admin");
  check("Admin reaches the admin overview", page.url().endsWith("/admin"));
  check("Overview shows moderation queue", await page.getByRole("heading", { name: "Platform overview" }).isVisible());
  await shot(page, "06-admin-overview-desktop");

  await page.goto(`${BASE}/admin/items?status=pending`, { waitUntil: "networkidle" });
  await shot(page, "07-admin-moderation-desktop");
  const row = page.locator("tr", { hasText: TITLE });
  check("Pending report appears in the queue", (await row.count()) === 1);
  await row.getByRole("button", { name: "Approve" }).click();
  await page.waitForTimeout(1500);
  await page.goto(`${BASE}/admin/items?status=pending`, { waitUntil: "networkidle" });
  check("Report leaves the pending queue after approval", (await page.locator("tr", { hasText: TITLE }).count()) === 0);

  await page.goto(`${BASE}/items?q=${encodeURIComponent(STAMP.toString())}`, { waitUntil: "networkidle" });
  check("Approved report appears in the public gallery", (await page.locator(".item-card").count()) === 1);
  await page.locator(".item-card").first().locator("a").first().click();
  await page.waitForURL("**/items/**", { timeout: 15000 });
  await page.waitForLoadState("networkidle");
  check("Public detail page opens", page.url().includes("/items/"));
  await shot(page, "08-item-detail-desktop");

  await logout(page);

  console.log("\n[5] Claims and contact exchange");
  await login(page, CLAIMANT, itemUrl.replace(BASE, ""));
  await page.goto(itemUrl, { waitUntil: "networkidle" });
  check("Student can see the live found item", await page.getByRole("heading", { name: TITLE }).first().isVisible());
  await page.getByLabel("How do you know this is yours?").fill(
    "I lost this umbrella outside the library on my way to the lab, it has my initials on the strap.",
  );
  await page.getByLabel("One detail only the owner would know").fill("My initials A.D. are written on the strap");
  await page.getByRole("button", { name: "Send claim" }).click();
  await page
    .getByText(/Claim sent\.|awaiting review/i)
    .first()
    .waitFor({ state: "visible", timeout: 10000 })
    .catch(() => {});
  check(
    "Claim submission is acknowledged",
    (await page.getByText("Claim sent.").count()) > 0 ||
      (await page.getByText("awaiting review").first().count()) > 0,
  );
  await logout(page);

  await login(page, STUDENT, "/dashboard");
  await page.goto(`${BASE}/dashboard/items/${itemId}`, { waitUntil: "networkidle" });
  check("Owner sees the claim with private proof", await page.getByText("My initials A.D.").isVisible());
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByText("Approved").first().waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
  await page.reload({ waitUntil: "networkidle" });
  check("Claim status becomes approved", await page.getByText("Approved").first().isVisible());

  await page.goto(itemUrl, { waitUntil: "networkidle" });
  check("Contact details are released after approval", await page.getByText(CLAIMANT.email).isVisible());

  console.log("\n[6] Duplicate detection, search, account settings");
  await page.goto(`${BASE}${REPORT_PATH}`, { waitUntil: "networkidle" });
  await page.getByLabel("Item name").fill(TITLE);
  await page.getByLabel("Category").selectOption("Wallets & Bags");
  await page.getByLabel("Date found").fill(today);
  await page.getByLabel("Where did you find it?").fill("E2E test bench, main corridor");
  await page.getByLabel("Description").fill(
    "A duplicate check submission describing the same blue umbrella found on the same bench, used to verify duplicate warnings.",
  );
  await page.getByRole("checkbox", { name: /This report is accurate/ }).check();
  await page.getByRole("button", { name: /Post found report/ }).click();
  await page
    .getByText("Similar reports already exist.")
    .waitFor({ state: "visible", timeout: 10000 })
    .catch(() => {});
  check("Duplicate submission is intercepted", await page.getByText("Similar reports already exist.").isVisible());

  page.once("dialog", (dialog) => dialog.accept());
  await page.goto(`${BASE}/dashboard/items/${itemId}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Mark recovered/ }).click();
  await page.getByText("Recovered", { exact: false }).first().waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
  await page.reload({ waitUntil: "networkidle" });
  check("Report can be marked recovered", await page.getByText("Recovered", { exact: false }).first().isVisible());

  await page.goto(`${BASE}/items?q=wallet`, { waitUntil: "networkidle" });
  check("Keyword search finds seeded item", (await page.locator(".item-card").count()) >= 1);

  await page.goto(`${BASE}/dashboard/account`, { waitUntil: "networkidle" });
  await shot(page, "09-account-desktop");
  await page.getByLabel("Phone number").fill("9820011999");
  await page.getByRole("button", { name: "Save contact details" }).click();
  await page.getByText("Contact details saved.").waitFor({ state: "visible", timeout: 10000 }).catch(() => {});
  check("Profile update persists", await page.getByText("Contact details saved.").isVisible());

  console.log("\n[7] Admin claims, users, flags, audit");
  await logout(page);
  await login(page, ADMIN, "/admin");
  for (const [p, heading] of [
    ["/admin/claims", "Claims"],
    ["/admin/users", "Students & staff"],
    ["/admin/flags", "Flagged listings"],
    ["/admin/audit", "Audit log"],
  ]) {
    await page.goto(`${BASE}${p}`, { waitUntil: "networkidle" });
    check(`Admin page ${p} renders`, await page.getByRole("heading", { name: heading, exact: true }).isVisible());
  }
  await page.goto(`${BASE}/admin/claims`, { waitUntil: "networkidle" });
  await shot(page, "10-admin-claims-desktop");
  await page.goto(`${BASE}/admin/users`, { waitUntil: "networkidle" });
  check("New student account is listed", await page.getByText(STUDENT.email).isVisible());

  console.log("\n[8] Mobile layout");
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await mobilePage.screenshot({ path: path.join(SHOTS, "11-home-mobile.png"), fullPage: true });
  const overflow = await mobilePage.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  check("No horizontal overflow on mobile home", !overflow);
  await mobilePage.locator("summary[aria-label='Open menu']").click();
  check("Mobile menu opens", await mobilePage.locator(".mobile-panel").isVisible());
  await mobilePage.goto(`${BASE}/items`, { waitUntil: "networkidle" });
  await mobilePage.screenshot({ path: path.join(SHOTS, "12-browse-mobile.png"), fullPage: true });
  const overflowItems = await mobilePage.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  check("No horizontal overflow on mobile browse", !overflowItems);
  await mobilePage.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await mobilePage.screenshot({ path: path.join(SHOTS, "13-login-mobile.png"), fullPage: true });

  console.log("\n[9] Security headers and API");
  const health = await page.request.get(`${BASE}/api/health`);
  check("Health endpoint responds", health.status() === 200);
  const home = await page.request.get(`${BASE}/`);
  check("X-Frame-Options set", (home.headers()["x-frame-options"] ?? "") === "DENY");
  check("CSP set", Boolean(home.headers()["content-security-policy"]));
  check("No X-Powered-By header", home.headers()["x-powered-by"] === undefined);
  const traversal = await page.request.get(`${BASE}/api/uploads/..%2f..%2fpackage.json`);
  check("Upload route rejects path traversal", traversal.status() === 404);
  const anonymousAdmin = await fetch(`${BASE}/admin/items`, { redirect: "manual" });
  check("Anonymous admin API request is redirected", [307, 302].includes(anonymousAdmin.status), String(anonymousAdmin.status));

  const failed = results.filter((entry) => !entry.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log("Failed:");
    for (const entry of failed) console.log(` - ${entry.name} ${entry.detail}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("\nE2E run crashed:", error);
  process.exitCode = 1;
});


