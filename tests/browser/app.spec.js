import { test, expect } from "@playwright/test";

async function awaken(page) {
  await page.clock.install();
  await page.goto("/");
  await page.clock.runFor(5000);
}

async function tap(page) {
  await page.locator("#void").click();
  await page.clock.runFor(2500);
}

test("begins completely black and accepts rapid clicks and keyboard requests", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.install();
  await page.goto("/");
  await expect(page.locator("#fortune")).toBeEmpty();
  expect(await page.locator("body").evaluate((body) => getComputedStyle(body).backgroundColor)).toBe("rgb(0, 0, 0)");
  await expect(page).toHaveTitle("Pessimism Prism");
  await expect(page.locator("#fortune-stage")).toHaveCSS("visibility", "hidden");
  await expect(page.locator("footer, .identity, #motion")).toHaveCount(0);
  await page.clock.fastForward(1300);
  await expect(page.locator("#fortune")).toBeEmpty();
  await page.clock.runFor(3700);
  const first = await page.locator("#fortune").textContent();
  expect(first.length).toBeGreaterThan(10);
  await page.locator("#void").click();
  await expect(page.locator("#fortune-stage")).toHaveClass("leaving");
  await page.locator("#void").click();
  await page.clock.runFor(700);
  const second = await page.locator("#fortune").textContent();
  expect(second).not.toBe(first);
  await page.locator("#void").press("Space");
  await page.clock.runFor(700);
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
  await page.getByRole("checkbox", { name: "Electrician", exact: true }).check();
  await page.getByRole("button", { name: "That's me. Make it worse." }).click();
  await page.clock.runFor(700);
  await expect(page.getByRole("dialog")).not.toBeVisible();
  const { professions } = await import("../../src/fortunes.js");
  expect(professions.find((p) => p.id === "electrician").fortunes).toContain(
    await page.locator("#fortune").getAttribute("aria-label")
  );
  await page.reload();
  await page.clock.runFor(5000);
  expect(professions.find((p) => p.id === "electrician").fortunes).toContain(
    await page.locator("#fortune").getAttribute("aria-label")
  );
  await page.locator("#void").press("p");
  await page.getByRole("button", { name: "Clear all / general misery only" }).click();
  await page.getByRole("button", { name: "That's me. Make it worse." }).click();
  await page.clock.runFor(700);
  const { general } = await import("../../src/fortunes.js");
  expect(general).toContain(await page.locator("#fortune").getAttribute("aria-label"));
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
  await page.locator("#void").press("p");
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
  await page.locator("#void").click();
  await page.clock.runFor(2500);
  const before = await page.locator("#fortune").textContent();
  expect(await page.evaluate(() => window.permissionCalls)).toBe(1);
  for (const x of [0, 24, -24, 24]) {
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }, x);
    await page.clock.fastForward(120);
  }
  await page.clock.runFor(700);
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
      await page.locator("#void").click();
      await page.clock.runFor(2500);
      await expect(page.locator("#status")).toContainText(mode === "denied" ? "denied" : "couldn't be enabled");
    } else {
      await expect(page.locator("#motion")).toHaveCount(0);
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
  await page.locator("#void").press("p");
  await page.getByRole("checkbox", { name: "Teacher / educator", exact: true }).check();
  await page.getByRole("button", { name: "That's me. Make it worse." }).click();
  await page.clock.runFor(700);
  const { professions } = await import("../../src/fortunes.js");
  expect(professions.find((p) => p.id === "teacher").fortunes).toContain(
    await page.locator("#fortune").getAttribute("aria-label")
  );
  await expect(page.locator("#status")).toContainText("this visit only");
});

test("small screens contain long fortunes and reduced motion disables the entrance", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await awaken(page);
  await page.evaluate(async () => {
    const { renderFortune } = await import("/src/triangle.js");
    renderFortune(document.getElementById("fortune"),
      "Your dependency will require a newer runtime than the one required by your other dependency.");
  });
  const fortune = await page.locator("#fortune").boundingBox();
  const triangle = await page.locator("#triangle").boundingBox();
  expect(fortune.y).toBeGreaterThan(triangle.y);
  expect(fortune.y + fortune.height).toBeLessThan(triangle.y + triangle.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.locator("#fortune-stage")).toHaveCSS("animation-name", "none");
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
  await page.clock.runFor(700);
  await expect(page.locator("#fortune")).not.toHaveText(before);
});

test("varies rotation and entrance/exit, renders bubbles, and refreshes on touch or click", async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    let value = 0;
    Math.random = () => {
      value = (value + 0.137) % 1;
      return value;
    };
  });
  await awaken(page);
  const firstAngle = await page.locator("#fortune-stage").evaluate((el) => el.style.getPropertyValue("--angle"));
  const first = await page.locator("#fortune").getAttribute("aria-label");
  if (testInfo.project.name === "phone") {
    await page.touchscreen.tap(20, 20);
  } else {
    await page.locator("#void").click();
  }
  await expect(page.locator("#fortune-stage")).toHaveClass("leaving");
  expect(await page.locator(".bubble").count()).toBeGreaterThanOrEqual(12);
  await page.clock.runFor(700);
  const secondAngle = await page.locator("#fortune-stage").evaluate((el) => el.style.getPropertyValue("--angle"));
  expect(Math.abs(parseFloat(firstAngle))).toBeLessThanOrEqual(30);
  expect(Math.abs(parseFloat(secondAngle))).toBeLessThanOrEqual(30);
  expect(secondAngle).not.toBe(firstAngle);
  await expect(page.locator("#fortune")).not.toHaveAttribute("aria-label", first);
  await expect(page.locator("#fortune-stage")).toHaveClass("arriving");
  await page.clock.runFor(4000);
  await expect(page.locator(".bubble")).toHaveCount(0);
});

test("shake is active before the first fortune without a tap", async ({ page }) => {
  await page.addInitScript(() => { window.DeviceMotionEvent = class extends Event {}; });
  await page.clock.install();
  await page.goto("/");
  await expect(page.locator("#fortune")).toBeEmpty();
  for (const x of [0, 24, -24, 24]) {
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }, x);
    await page.clock.runFor(120);
  }
  await expect(page.locator("#fortune")).toBeEmpty();
  await page.clock.runFor(700);
  await expect(page.locator("#fortune")).not.toBeEmpty();
});

test("every prediction fits inside the triangle", async ({ page }) => {
  await awaken(page);
  const failures = await page.evaluate(async () => {
    const { general, professions } = await import("/src/fortunes.js");
    const { renderFortune } = await import("/src/triangle.js");
    const text = document.getElementById("fortune");
    const failures = [];
    for (const prediction of [...general, ...professions.flatMap((p) => p.fortunes)]) {
      renderFortune(text, prediction);
      for (const line of text.children) {
        const box = line.getBBox();
        const bottom = box.y + box.height;
        const left = 80 + (bottom - 80) * 420 / 728;
        const right = 920 - (bottom - 80) * 420 / 728;
        if (box.y < 80 || box.x < left || box.x + box.width > right || bottom > 808) {
          failures.push({ prediction, line: line.textContent });
        }
      }
    }
    return failures;
  });
  expect(failures).toEqual([]);
});

test("intro dismisses on tap and multiple professions persist through visible controls", async ({ page }) => {
  await awaken(page);
  await expect(page.locator("#intro")).toBeVisible();
  await tap(page);
  await expect(page.locator("#intro")).toBeHidden();
  await page.getByRole("button", { name: "Misery customisation", exact: true }).click();
  await page.getByRole("checkbox", { name: "Teacher / educator", exact: true }).check();
  await page.getByRole("checkbox", { name: "Electrician", exact: true }).check();
  await page.locator(".submit").click();
  await page.reload();
  await page.clock.runFor(5000);
  await page.getByRole("button", { name: "Misery customisation", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Teacher / educator", exact: true })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Electrician", exact: true })).toBeChecked();
  await expect(page.getByRole("checkbox")).toHaveCount(28);
});

test("new misery sources blend with general and the blend choice persists", async ({ page }) => {
  await page.addInitScript(() => { Math.random = () => 0.99; });
  await awaken(page);
  await page.getByRole("button", { name: "Misery customisation" }).click();
  await expect(page.getByRole("checkbox", { name: "Blend in general misery" })).toBeChecked();
  for (const name of ["Parent", "Christmas with in-laws", "Farmer"]) {
    await page.getByRole("checkbox", { name, exact: true }).check();
  }
  await page.locator(".submit").click();
  await page.clock.runFor(700);
  const { general, professions } = await import("../../src/fortunes.js");
  expect(professions.find((p) => p.id === "parent").fortunes).toContain(
    await page.locator("#fortune").getAttribute("aria-label")
  );
  await tap(page);
  expect(general).toContain(await page.locator("#fortune").getAttribute("aria-label"));
  await page.getByRole("button", { name: "Misery customisation" }).click();
  await page.getByRole("checkbox", { name: "Blend in general misery" }).uncheck();
  await page.locator(".submit").click();
  await page.reload();
  await page.clock.runFor(5000);
  await page.getByRole("button", { name: "Misery customisation" }).click();
  await expect(page.getByRole("checkbox", { name: "Blend in general misery" })).not.toBeChecked();
  for (const name of ["Parent", "Christmas with in-laws", "Farmer"]) {
    await expect(page.getByRole("checkbox", { name, exact: true })).toBeChecked();
  }
  await page.getByRole("button", { name: "Clear all / general misery only" }).click();
  await expect(page.getByRole("checkbox", { name: "Blend in general misery" })).toBeChecked();
});

test("clear triangle retains its rotated and tilted transform after animation completes", async ({ page }) => {
  await awaken(page);
  const stage = page.locator("#fortune-stage");
  await stage.evaluate((el) => el.getAnimations().forEach((animation) => animation.finish()));
  const transform = await stage.evaluate((el) => getComputedStyle(el).transform);
  expect(transform).not.toBe("none");
  expect(transform).not.toBe("matrix(1, 0, 0, 1, 0, 0)");
  await stage.evaluate((el) => el.getAnimations().forEach((animation) => animation.cancel()));
  await expect(stage).toHaveCSS("transform", transform);
});

test("a gentle shake dismisses the introductory overlay", async ({ page }) => {
  await page.addInitScript(() => { window.DeviceMotionEvent = class extends Event {}; });
  await page.clock.install();
  await page.goto("/");
  await expect(page.locator("#intro")).toBeVisible();
  for (const x of [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 0]) {
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }, x);
    await page.clock.runFor(25);
  }
  await expect(page.locator("#intro")).toBeHidden();
  await page.clock.runFor(700);
  await expect(page.locator("#fortune")).not.toBeEmpty();
});

test("continued shaking holds the triangle back, scales bubbles, and renews screen wake lock", async ({ page }) => {
  await page.addInitScript(() => {
    window.DeviceMotionEvent = class extends Event {};
    window.wakeRequests = 0;
    window.wakeReleases = 0;
    Object.defineProperty(navigator, "wakeLock", { value: {
      async request() {
        window.wakeRequests++;
        return { async release() { window.wakeReleases++; } };
      }
    } });
  });
  await page.clock.install();
  await page.goto("/");
  async function motion(x) {
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }, x);
    await page.clock.runFor(120);
  }
  await motion(0);
  await motion(6);
  await motion(-6);
  const gentleCount = await page.locator(".bubble").count();
  await expect(page.locator("#fortune-stage")).toHaveCSS("visibility", "hidden");
  await motion(30);
  expect(await page.locator(".bubble").count()).toBeGreaterThan(gentleCount);
  for (let i = 0; i < 20; i++) await motion(i % 2 ? 30 : -30);
  await expect(page.locator("#fortune")).toBeEmpty();
  await expect(page.locator("#fortune-stage")).toHaveCSS("visibility", "hidden");
  await page.clock.runFor(700);
  await expect(page.locator("#fortune")).not.toBeEmpty();
  await page.clock.runFor(26000);
  await motion(0);
  await motion(6);
  await motion(-6);
  await page.clock.runFor(700);
  await page.clock.runFor(5000);
  expect(await page.evaluate(() => window.wakeReleases)).toBe(0);
  await page.clock.runFor(26000);
  expect(await page.evaluate(() => window.wakeReleases)).toBe(1);
});

test("first motion makes bubbles and continued shaking builds bounded foam that clears", async ({ page }) => {
  await page.addInitScript(() => { window.DeviceMotionEvent = class extends Event {}; });
  await page.clock.install();
  await page.goto("/");
  async function motion(x) {
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }, x);
    await page.clock.runFor(120);
  }
  await motion(0);
  await motion(6);
  const { firstCount, introVisible } = await page.evaluate(() => {
    const bubbles = document.querySelectorAll(".bubble");
    if (bubbles[0]) bubbles[0].dataset.first = "true";
    const introVisible = !document.getElementById("intro").hidden;
    const event = new Event("devicemotion");
    event.acceleration = { x: -6, y: 0, z: 0 };
    window.dispatchEvent(event);
    return { firstCount: bubbles.length, introVisible };
  });
  expect(firstCount).toBeGreaterThan(0);
  expect(introVisible).toBe(true);
  await page.clock.runFor(120);
  expect(await page.locator(".bubble").count()).toBeGreaterThan(firstCount);
  await expect(page.locator('[data-first="true"]')).toHaveCount(1);
  for (let i = 0; i < 30; i++) await motion(i % 2 ? 30 : -30);
  const foamyCount = await page.locator(".bubble").count();
  expect(foamyCount).toBeGreaterThan(150);
  expect(foamyCount).toBeLessThanOrEqual(240);
  await expect(page.locator("#fortune-stage")).toHaveCSS("visibility", "hidden");
  await page.clock.runFor(700);
  await expect(page.locator("#fortune")).not.toBeEmpty();
  expect(await page.locator(".bubble").count()).toBeGreaterThan(0);
  await page.clock.runFor(4500);
  await expect(page.locator(".bubble")).toHaveCount(0);
});

test("shake bubbles rise continuously and survive the triangle reveal", async ({ page }) => {
  await page.addInitScript(() => { window.DeviceMotionEvent = class extends Event {}; });
  await page.clock.install();
  await page.goto("/");
  for (const x of [0, 6, -6]) {
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }, x);
    await page.clock.runFor(120);
  }
  const duringShake = await page.evaluate(() => {
    const bubble = document.querySelector(".bubble");
    bubble.dataset.preserved = "true";
    window.preservedAnimation = bubble.getAnimations()[0];
    return {
      animation: getComputedStyle(bubble).animationName,
      stageVisibility: getComputedStyle(document.getElementById("fortune-stage")).visibility
    };
  });
  expect(duringShake.animation).toBe("rise");
  expect(duringShake.stageVisibility).toBe("hidden");
  const bubble = page.locator('[data-preserved="true"]');
  await page.clock.runFor(700);
  await expect(page.locator("#fortune")).not.toBeEmpty();
  await expect(bubble).toHaveCount(1);
  await expect(bubble).toHaveClass("bubble");
  await expect(bubble).toHaveCSS("animation-name", "rise");
  expect(await bubble.evaluate((element) => element.getAnimations()[0] === window.preservedAnimation)).toBe(true);
  await page.clock.runFor(4500);
  await expect(bubble).toHaveCount(0);
});

test("bubble layer moves opposite device acceleration, accounts for screen orientation, and settles", async ({ page }) => {
  await page.addInitScript(() => {
    window.DeviceMotionEvent = class extends Event {};
    Object.defineProperty(screen, "orientation", { value: { angle: 0 }, configurable: true });
  });
  await page.clock.install();
  await page.goto("/");
  async function motion(x, y, withGravity = false) {
    return page.evaluate(({ x, y, withGravity }) => {
      const event = new Event("devicemotion");
      event.acceleration = withGravity ? null : { x, y, z: 0 };
      event.accelerationIncludingGravity = withGravity ? { x, y, z: 0 } : null;
      window.dispatchEvent(event);
      const style = document.getElementById("bubbles").style;
      return [parseFloat(style.getPropertyValue("--motion-x")), parseFloat(style.getPropertyValue("--motion-y"))];
    }, { x, y, withGravity });
  }
  expect(await motion(6, 4)).toEqual([-12, 8]);
  expect(await motion(-6, -4)).toEqual([12, -8]);
  await page.evaluate(() => { screen.orientation.angle = 90; });
  expect(await motion(2, 3)).toEqual([-6, -4]);
  await page.evaluate(() => { screen.orientation.angle = 0; });
  expect(await motion(0, 9.8, true)).toEqual([0, 0]);
  const [x, y] = await motion(6, 9.8, true);
  expect(x).toBeLessThan(0);
  expect(y).toBe(0);
  await page.clock.runFor(300);
  const offsets = await page.locator("#bubbles").evaluate((element) => [
    element.style.getPropertyValue("--motion-x"), element.style.getPropertyValue("--motion-y")
  ]);
  expect(offsets).toEqual(["0px", "0px"]);
});

test("bubbles drift toward the top while they form", async ({ page }) => {
  await page.addInitScript(() => { window.DeviceMotionEvent = class extends Event {}; });
  await page.clock.install();
  await page.goto("/");
  for (const x of [0, 6, -6]) {
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }, x);
    await page.clock.runFor(120);
  }
  const positions = await page.locator(".bubble").first().evaluate((element) => {
    const animation = element.getAnimations()[0];
    animation.pause();
    animation.currentTime = 200;
    const start = element.getBoundingClientRect().top;
    animation.currentTime = 1200;
    const end = element.getBoundingClientRect().top;
    return { start, end };
  });
  expect(positions.end).toBeLessThan(positions.start - 20);
});

test("existing bubbles keep rising and responding during sustained shaking at the foam limit", async ({ page }) => {
  await page.addInitScript(() => { window.DeviceMotionEvent = class extends Event {}; });
  await page.clock.install();
  await page.goto("/");
  await page.evaluate(() => {
    for (const x of [0, 6]) {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }
    const bubble = document.querySelector(".bubble");
    bubble.dataset.tracked = "true";
    window.trackedBubble = bubble;
    window.trackedAnimation = bubble.getAnimations()[0];
    window.startY = new DOMMatrix(getComputedStyle(bubble).transform).m42;
  });
  for (let i = 0; i < 12; i++) {
    await page.clock.runFor(100);
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }, i % 2 ? 30 : -30);
  }
  const movement = await page.evaluate(() => {
    const bubble = window.trackedBubble;
    const layer = document.getElementById("bubbles");
    return {
      connected: bubble.isConnected,
      sameAnimation: bubble.getAnimations()[0] === window.trackedAnimation,
      upward: new DOMMatrix(getComputedStyle(bubble).transform).m42 < window.startY - 20,
      count: layer.childElementCount,
      layerX: new DOMMatrix(getComputedStyle(layer).transform).m41,
      triangle: getComputedStyle(document.getElementById("fortune-stage")).visibility
    };
  });
  expect(movement).toEqual({
    connected: true, sameAnimation: true, upward: true, count: 240,
    layerX: -35, triangle: "hidden"
  });
});

test("tapping adds bubbles without removing existing floating bubbles", async ({ page }) => {
  await awaken(page);
  await page.locator("#void").click();
  await page.locator(".bubble").first().evaluate((bubble) => { bubble.dataset.preserved = "true"; });
  await page.locator("#void").click();
  await expect(page.locator('[data-preserved="true"]')).toHaveCount(1);
  expect(await page.locator(".bubble").count()).toBeGreaterThanOrEqual(24);
});

test("reduced motion suppresses foam on the first impulse", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => { window.DeviceMotionEvent = class extends Event {}; });
  await page.clock.install();
  await page.goto("/");
  for (const x of [0, 6, -6]) {
    await page.evaluate((x) => {
      const event = new Event("devicemotion");
      event.acceleration = { x, y: 0, z: 0 };
      window.dispatchEvent(event);
    }, x);
    await page.clock.runFor(120);
  }
  await expect(page.locator(".bubble")).toHaveCount(0);
  await page.clock.runFor(700);
  await expect(page.locator("#fortune")).not.toBeEmpty();
});

for (const mode of ["unsupported", "denied"]) {
  test(`screen wake ${mode} reports the limitation without breaking fortunes`, async ({ page }) => {
    await page.addInitScript((mode) => {
      Object.defineProperty(navigator, "wakeLock", { value: mode === "unsupported" ? undefined : {
        async request() { throw new DOMException("Denied", "NotAllowedError"); }
      } });
    }, mode);
    await awaken(page);
    await tap(page);
    await expect(page.locator("#status")).toContainText("normal screen timeout still applies");
    await expect(page.locator("#fortune")).not.toBeEmpty();
  });
}

test("a second shake during the old cooldown interrupts surfacing and renews the wake window", async ({ page }) => {
  await page.addInitScript(() => {
    window.DeviceMotionEvent = class extends Event {};
    window.wakeReleases = 0;
    Object.defineProperty(navigator, "wakeLock", { value: {
      async request() { return { async release() { window.wakeReleases++; } }; }
    } });
  });
  await page.clock.install();
  await page.goto("/");
  async function shake() {
    for (const x of [0, 7, -7]) {
      await page.evaluate((x) => {
        const event = new Event("devicemotion");
        event.acceleration = { x, y: 0, z: 0 };
        window.dispatchEvent(event);
      }, x);
      await page.clock.runFor(120);
    }
  }
  await shake();
  await page.clock.runFor(700);
  await expect(page.locator("#fortune-stage")).toHaveClass("arriving");
  await shake();
  await expect(page.locator("#fortune-stage")).toHaveCSS("visibility", "hidden");
  await page.clock.runFor(700);
  await expect(page.locator("#fortune-stage")).toHaveClass("arriving");
  await page.clock.runFor(29000);
  expect(await page.evaluate(() => window.wakeReleases)).toBe(0);
  await page.clock.runFor(1500);
  expect(await page.evaluate(() => window.wakeReleases)).toBe(1);
});
