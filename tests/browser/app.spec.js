import { test, expect } from "@playwright/test";

async function awaken(page) {
  await page.clock.install();
  await page.goto("/");
  await page.clock.runFor(5000);
}

async function tap(page) {
  await page.locator("#void").click();
  await page.clock.fastForward(2000);
}

test("begins completely black, reveals a fortune, accepts tap and keyboard without flooding", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.install();
  await page.goto("/");
  await expect(page.locator("#fortune")).toBeEmpty();
  expect(await page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor)).toBe("rgb(0, 0, 0)");
  await expect(page.locator(".identity")).toHaveCSS("opacity", "0");
  await expect(page.locator("footer")).toHaveCSS("opacity", "0");
  expect(await page.locator("footer").evaluate((footer) => footer.inert)).toBe(true);
  await page.clock.fastForward(1300);
  await expect(page.locator("#fortune")).toBeEmpty();
  await page.clock.runFor(3700);
  const first = await page.locator("#fortune").textContent();
  expect(first.length).toBeGreaterThan(10);
  await page.locator("#void").click();
  const second = await page.locator("#fortune").textContent();
  expect(second).not.toBe(first);
  await page.locator("#void").click();
  await expect(page.locator("#fortune")).toHaveText(second);
  await page.clock.fastForward(2100);
  await page.locator("#void").press("Space");
  await expect(page.locator("#fortune")).not.toHaveText(second);
  expect(errors).toEqual([]);
});

test("prompts after three requests, targets the profession, persists it and can return to general", async ({ page }) => {
  await awaken(page);
  await tap(page);
  await tap(page);
  await tap(page);
  await page.clock.fastForward(600);
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Your daily burden").selectOption("electrician");
  await page.getByRole("button", { name: "That's me. Make it worse." }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.locator("#provenance")).toContainText("electrician");
  await page.reload();
  await page.clock.runFor(5000);
  await expect(page.locator("#provenance")).toContainText("electrician");
  await page.getByRole("button", { name: "Change your daily burden" }).click();
  await page.getByLabel("Your daily burden").selectOption("");
  await page.getByRole("button", { name: "That's me. Make it worse." }).click();
  await expect(page.locator("#provenance")).toHaveText("The void has spoken");
});

test("dismissing the profession prompt is remembered and it remains manually available", async ({ page }) => {
  await awaken(page);
  await tap(page);
  await tap(page);
  await tap(page);
  await page.clock.fastForward(600);
  await page.getByRole("button", { name: "My life is already specific enough" }).click();
  await page.reload();
  await page.clock.runFor(5000);
  await tap(page);
  await tap(page);
  await tap(page);
  await page.clock.fastForward(600);
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: "Personalise the misery" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
});

test("iOS-style permission requests happen on a gesture; granted motion draws a new fortune", async ({ page }) => {
  await page.addInitScript(() => {
    window.permissionCalls = 0;
    window.DeviceMotionEvent = class extends Event {
      static async requestPermission() {
        window.permissionCalls++;
        return "granted";
      }
    };
  });
  await awaken(page);
  expect(await page.evaluate(() => window.permissionCalls)).toBe(0);
  const before = await page.locator("#fortune").textContent();
  await page.getByRole("button", { name: "Enable shaking" }).click();
  await expect(page.locator("#status")).toContainText("Shaking enabled");
  expect(await page.evaluate(() => window.permissionCalls)).toBe(1);
  for (const x of [0, 24, -24, 24]) {
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }, x);
    await page.clock.fastForward(120);
  }
  await expect(page.locator("#fortune")).not.toHaveText(before);
});

for (const mode of ["denied", "error", "unavailable"]) {
  test(`motion ${mode} leaves a working tap fallback`, async ({ page }) => {
    await page.addInitScript((mode) => {
      if (mode === "unavailable") {
        Object.defineProperty(window, "DeviceMotionEvent", { value: undefined, configurable: true });
      } else {
        window.DeviceMotionEvent = class extends Event {
          static async requestPermission() {
            if (mode === "error") throw new Error("Permission service unavailable");
            return "denied";
          }
        };
      }
    }, mode);
    await awaken(page);
    if (mode !== "unavailable") {
      await page.getByRole("button", { name: "Enable shaking" }).click();
      await expect(page.locator("#status")).toContainText(mode === "denied" ? "denied" : "couldn't be enabled");
    } else {
      await expect(page.locator("#motion")).toBeHidden();
    }
    const before = await page.locator("#fortune").textContent();
    await tap(page);
    await expect(page.locator("#fortune")).not.toHaveText(before);
  });
}

test("blocked storage is disclosed without preventing personalisation", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() { throw new DOMException("Storage blocked", "SecurityError"); }
    });
  });
  await awaken(page);
  await expect(page.locator("#status")).toContainText("Saved preferences are unavailable");
  await page.getByRole("button", { name: "Personalise the misery" }).click();
  await page.getByLabel("Your daily burden").selectOption("teacher");
  await page.getByRole("button", { name: "That's me. Make it worse." }).click();
  await expect(page.locator("#provenance")).toContainText("teacher");
  await expect(page.locator("#status")).toContainText("this visit only");
});

test("small screens keep long fortunes clear of controls and reduced motion disables the entrance", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await awaken(page);
  await page.evaluate(() => {
    document.getElementById("fortune").textContent =
      "Your dependency will require a newer runtime than the one required by your other dependency.";
  });
  const fortune = await page.locator("#fortune").boundingBox();
  const footer = await page.locator("footer").boundingBox();
  expect(fortune.y + fortune.height).toBeLessThan(footer.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.locator("#fortune-stage")).toHaveCSS("animation-duration", "1e-05s");
});

test("automatic motion works without a permission API and ignores null sensor values", async ({ page }) => {
  await page.addInitScript(() => {
    window.DeviceMotionEvent = class extends Event {};
  });
  await awaken(page);
  const before = await page.locator("#fortune").textContent();
  await page.evaluate(() => {
    const event = new Event("devicemotion");
    event.acceleration = { x: null, y: null, z: null };
    event.accelerationIncludingGravity = { x: null, y: null, z: null };
    window.dispatchEvent(event);
  });
  await expect(page.locator("#fortune")).toHaveText(before);
  for (const x of [0, 24, -24, 24]) {
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x: null, y: null, z: null };
      event.accelerationIncludingGravity = { x, y: 0, z: 9.8 };
      window.dispatchEvent(event);
    }, x);
    await page.clock.fastForward(120);
  }
  await expect(page.locator("#fortune")).not.toHaveText(before);
});
