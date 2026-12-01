import { professions } from "./fortunes.js";
import { createOracle, createShakeDetector, readPreferences } from "./core.js";
import { renderFortune } from "./triangle.js";

const $ = (id) => document.getElementById(id);
const voidElement = $("void");
const stage = $("fortune-stage");
const dialog = $("profession-dialog");
const select = $("profession");
const oracle = createOracle();
let preferences = { professions: [], asked: false, includeGeneral: true };
let storageNotice = "";
let wakeNotice = "";
let statusMessage = "";
let userDraws = 0;
let initialTimer;
let promptTimer;
let transitionTimer;
let hasFortune = false;
let motionEnabled = false;
let permissionPending = false;
let permissionAttempted = false;
let wakeLock;
let wakePending = false;
let wakeTimer;
let wakeUntil = 0;
let wakeFailed = false;
let shaking = false;
let settleTimer;
let motionTimer;
let gravityBaseline;
let gravitySampleTime;

function notify(message) {
  if (message !== undefined) statusMessage = message;
  $("status").textContent = [statusMessage, storageNotice, wakeNotice].filter(Boolean).join(" ");
}

async function keepScreenAwake() {
  if (document.hidden) return;
  wakeUntil = performance.now() + 30000;
  clearTimeout(wakeTimer);
  wakeTimer = setTimeout(releaseScreen, 30000);
  if (!navigator.wakeLock) {
    wakeNotice = "Keeping the screen awake isn't supported here. Your device's normal screen timeout still applies.";
    notify();
    return;
  }
  if (wakeLock || wakePending || wakeFailed) return;
  wakePending = true;
  try {
    const lock = await navigator.wakeLock.request("screen");
    wakeLock = lock;
    wakeNotice = "";
    notify();
    lock.addEventListener?.("release", () => {
      if (wakeLock === lock) wakeLock = undefined;
    });
    if (document.hidden || performance.now() >= wakeUntil) await releaseScreen();
  } catch (error) {
    wakeFailed = true;
    console.warn("Pessimism Prism could not keep the screen awake:", error);
    wakeNotice = "Screen wake access was denied or unavailable. Your device's normal screen timeout still applies.";
    notify();
  } finally {
    wakePending = false;
  }
}

async function releaseScreen() {
  wakeUntil = 0;
  const lock = wakeLock;
  wakeLock = undefined;
  if (!lock) return;
  try {
    await lock.release();
  } catch (error) {
    console.warn("Pessimism Prism could not release the screen wake lock:", error);
    wakeNotice = "Screen wake lock couldn't be released. Switching away from this page releases it.";
    notify();
  }
}

try {
  preferences = readPreferences(window.localStorage);
} catch (error) {
  console.warn("Pessimism Prism could not read saved preferences:", error);
  storageNotice = "Saved preferences are unavailable. Your choices still work for this visit.";
}

function savePreferences() {
  try {
    window.localStorage.setItem("pessimistic-prism", JSON.stringify(preferences));
  } catch (error) {
    console.warn("Pessimism Prism could not save preferences:", error);
    storageNotice = "Your browser couldn't save this choice. It will last for this visit only.";
  }
  notify("");
}

for (const { id, label } of professions) {
  const option = document.createElement("label");
  const input = document.createElement("input");
  input.type = "checkbox";
  input.name = "professions";
  input.value = id;
  option.append(input, document.createTextNode(label));
  $("profession-options").append(option);
}

function syncProfessions() {
  $("include-general").checked = preferences.includeGeneral;
  for (const input of select.querySelectorAll("input")) {
    input.checked = preferences.professions.includes(input.value);
  }
}
syncProfessions();

function openProfessions() {
  clearTimeout(promptTimer);
  if (dialog.open) return;
  syncProfessions();
  dialog.showModal();
}
$("profession-button").addEventListener("click", openProfessions);
$("clear-professions").addEventListener("click", () => {
  for (const input of select.querySelectorAll("input")) input.checked = false;
  $("include-general").checked = true;
});

function between(min, max) {
  return min + Math.random() * (max - min);
}

function makeBubbles(count = 12) {
  const bubbles = $("bubbles");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const limit = 240;
  count = Math.min(count, limit - bubbles.childElementCount);
  const batch = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const bubble = document.createElement("span");
    bubble.className = "bubble";
    bubble.style.setProperty("--x", `${between(8, 92)}%`);
    bubble.style.setProperty("--y", `${between(20, 105)}%`);
    bubble.style.setProperty("--size", `${between(5, 32)}px`);
    bubble.style.setProperty("--duration", `${between(2, 4)}s`);
    bubble.style.setProperty("--delay", `${between(0, 0.15)}s`);
    bubble.style.setProperty("--drift", `${between(-50, 50)}px`);
    bubble.addEventListener("animationend", (event) => {
      if (event.animationName === "rise") bubble.remove();
    });
    batch.append(bubble);
  }
  bubbles.append(batch);
}

function draw(userInitiated = true, preserveBubbles = false) {
  if (dialog.open || document.hidden || shaking) return;
  if (userInitiated) keepScreenAwake();
  clearTimeout(initialTimer);
  clearTimeout(transitionTimer);
  if (userInitiated) $("intro").hidden = true;
  const result = oracle.draw(preferences.professions, preferences.includeGeneral);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const exitDuration = reduced || !hasFortune ? 0 : between(300, 650);
  const oldAngle = parseFloat(stage.style.getPropertyValue("--angle")) || 0;
  stage.style.setProperty("--exit-from", getComputedStyle(stage).transform);
  stage.style.setProperty("--exit-duration", `${exitDuration}ms`);
  stage.style.setProperty("--exit-x", `${between(-70, 70)}px`);
  stage.style.setProperty("--exit-y", `${between(-50, 90)}px`);
  stage.style.setProperty("--exit-tilt", `${between(-35, 35)}deg`);
  stage.style.setProperty("--exit-angle", `${oldAngle + between(-100, 100)}deg`);
  stage.style.setProperty("--exit-blur", `${between(10, 28)}px`);
  if (exitDuration) {
    stage.classList.remove("arriving", "leaving");
    void stage.offsetWidth;
    stage.classList.add("leaving");
  }
  if (!preserveBubbles) makeBubbles();
  const arrive = () => {
    const angle = between(-30, 30);
    stage.style.setProperty("--angle", `${angle}deg`);
    stage.style.setProperty("--rest-tilt-x", `${between(-9, 9)}deg`);
    stage.style.setProperty("--rest-tilt-y", `${between(-9, 9)}deg`);
    stage.style.setProperty("--start-angle", `${angle + between(-140, 140)}deg`);
    stage.style.setProperty("--start-x", `${between(-80, 80)}px`);
    stage.style.setProperty("--start-y", `${between(35, 110)}px`);
    stage.style.setProperty("--start-tilt-x", `${between(-40, 40)}deg`);
    stage.style.setProperty("--start-tilt-y", `${between(-40, 40)}deg`);
    stage.style.setProperty("--start-blur", `${between(16, 30)}px`);
    stage.style.setProperty("--arrival-duration", `${between(1.5, 2.4)}s`);
    renderFortune($("fortune"), result.text);
    $("announcement").textContent = result.text;
    stage.classList.remove("arriving", "leaving");
    void stage.offsetWidth;
    stage.classList.add("arriving");
    hasFortune = true;
  };
  if (exitDuration) transitionTimer = setTimeout(arrive, exitDuration);
  else arrive();
  if (userInitiated) {
    userDraws++;
    if (userDraws >= 3 && !preferences.asked) {
      clearTimeout(promptTimer);
      promptTimer = setTimeout(() => {
        if (!document.hidden) openProfessions();
      }, 2400);
    }
  }
}

voidElement.addEventListener("pointerdown", () => {
  enableMotion();
  wakeFailed = false;
  keepScreenAwake();
});
voidElement.addEventListener("click", () => draw());
voidElement.addEventListener("contextmenu", (event) => {
  event.preventDefault();
  openProfessions();
});
voidElement.addEventListener("keydown", (event) => {
  if (event.key.toLowerCase() === "p") {
    event.preventDefault();
    openProfessions();
  }
  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
    enableMotion();
    draw();
  }
});

function stir(intensity = 5) {
  if (!shaking) {
    shaking = true;
    clearTimeout(initialTimer);
    clearTimeout(transitionTimer);
    clearTimeout(promptTimer);
    stage.classList.remove("arriving", "leaving");
    hasFortune = false;
    $("intro").hidden = true;
  }
  keepScreenAwake();
  clearTimeout(settleTimer);
  settleTimer = setTimeout(() => {
    shaking = false;
    draw(true, true);
  }, 650);
}

const shake = createShakeDetector((intensity) => stir(intensity), {
  cooldown: 0,
  onImpulse: (intensity) => {
    makeBubbles(Math.min(70, Math.round(14 + intensity * 1.5)));
    if (shaking) stir(intensity);
  }
});

function moveBubbles(acceleration, includesGravity) {
  if (!acceleration || !["x", "y", "z"].every((axis) => Number.isFinite(acceleration[axis])) ||
      matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let { x, y } = acceleration;
  if (includesGravity) {
    const now = performance.now();
    if (!gravityBaseline || now - gravitySampleTime > 500) gravityBaseline = { x, y };
    gravitySampleTime = now;
    gravityBaseline.x += (x - gravityBaseline.x) * 0.15;
    gravityBaseline.y += (y - gravityBaseline.y) * 0.15;
    x -= gravityBaseline.x;
    y -= gravityBaseline.y;
  }
  const radians = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180;
  const screenX = x * Math.cos(radians) + y * Math.sin(radians);
  const screenY = -x * Math.sin(radians) + y * Math.cos(radians);
  const clamp = (value) => Math.max(-35, Math.min(35, value));
  const bubbles = $("bubbles");
  bubbles.style.setProperty("--motion-x", `${clamp(-screenX * 2).toFixed(2)}px`);
  bubbles.style.setProperty("--motion-y", `${clamp(screenY * 2).toFixed(2)}px`);
  clearTimeout(motionTimer);
  motionTimer = setTimeout(resetBubbleMotion, 250);
}

function resetBubbleMotion() {
  $("bubbles").style.setProperty("--motion-x", "0px");
  $("bubbles").style.setProperty("--motion-y", "0px");
}

function onMotion(event) {
  if (!document.hidden && !dialog.open) {
    const acceleration = event.acceleration;
    const usable = acceleration && ["x", "y", "z"].every((axis) => Number.isFinite(acceleration[axis]));
    const sample = usable ? acceleration : event.accelerationIncludingGravity;
    moveBubbles(sample, !usable);
    shake.sample(sample);
  }
}

function startMotion() {
  if (motionEnabled) return;
  window.addEventListener("devicemotion", onMotion);
  motionEnabled = true;
}

const Motion = window.DeviceMotionEvent;
if (Motion) startMotion();

async function enableMotion() {
  if (typeof Motion?.requestPermission !== "function" || permissionPending || permissionAttempted) return;
  permissionPending = true;
  permissionAttempted = true;
  try {
    const permission = await Motion.requestPermission();
    if (permission === "granted") {
      startMotion();
      notify("");
    } else {
      notify("Motion access was denied. Tap the darkness for exactly the same misery.");
    }
  } catch (error) {
    console.warn("Pessimism Prism could not enable motion:", error);
    notify("Motion access couldn't be enabled. Tap the darkness instead.");
  } finally {
    permissionPending = false;
  }
}

$("profession-form").addEventListener("submit", (event) => {
  event.preventDefault();
  preferences = {
    professions: [...select.querySelectorAll("input:checked")].map((input) => input.value),
    includeGeneral: $("include-general").checked,
    asked: true
  };
  savePreferences();
  dialog.close();
  draw(false);
  voidElement.focus({ preventScroll: true });
});

function dismissPrompt() {
  preferences.asked = true;
  savePreferences();
  shake.reset();
}

$("skip").addEventListener("click", () => {
  dismissPrompt();
  dialog.close();
  voidElement.focus({ preventScroll: true });
});
dialog.addEventListener("cancel", dismissPrompt);
dialog.addEventListener("close", () => shake.reset());
document.addEventListener("visibilitychange", () => {
  shake.reset();
  if (document.hidden) {
    clearTimeout(promptTimer);
    clearTimeout(settleTimer);
    clearTimeout(motionTimer);
    gravityBaseline = undefined;
    resetBubbleMotion();
    clearTimeout(transitionTimer);
    shaking = false;
    clearTimeout(wakeTimer);
    releaseScreen();
  }
});

initialTimer = setTimeout(() => draw(false), 1600);
notify("");
