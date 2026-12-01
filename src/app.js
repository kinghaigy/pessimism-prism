import { professions } from "./fortunes.js";
import { createOracle, createShakeDetector, readPreferences } from "./core.js";
import { renderFortune } from "./triangle.js";

const $ = (id) => document.getElementById(id);
const voidElement = $("void");
const stage = $("fortune-stage");
const dialog = $("profession-dialog");
const select = $("profession");
const oracle = createOracle();
let preferences = { profession: "", asked: false };
let storageNotice = "";
let userDraws = 0;
let lastDraw = -Infinity;
let initialTimer;
let promptTimer;
let motionEnabled = false;
let permissionPending = false;
let permissionAttempted = false;

function notify(message) {
  $("status").textContent = [message, storageNotice].filter(Boolean).join(" ");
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
  select.add(new Option(label, id));
}
select.value = preferences.profession;

function openProfessions() {
  clearTimeout(promptTimer);
  if (dialog.open) return;
  select.value = preferences.profession;
  dialog.showModal();
}

function draw(userInitiated = true) {
  const time = performance.now();
  if (dialog.open || document.hidden || time - lastDraw < 2300) return;
  lastDraw = time;
  clearTimeout(initialTimer);
  const result = oracle.draw(preferences.profession);
  renderFortune($("fortune"), result.text);
  $("announcement").textContent = result.text;
  stage.classList.remove("arriving");
  void stage.offsetWidth;
  stage.classList.add("arriving");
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

voidElement.addEventListener("pointerdown", enableMotion);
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

const shake = createShakeDetector(() => draw());
function onMotion(event) {
  if (!document.hidden && !dialog.open) {
    const acceleration = event.acceleration;
    const usable = acceleration && ["x", "y", "z"].every((axis) => Number.isFinite(acceleration[axis]));
    shake.sample(usable ? acceleration : event.accelerationIncludingGravity);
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
  preferences = { profession: select.value, asked: true };
  savePreferences();
  dialog.close();
  lastDraw = -Infinity;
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
  if (document.hidden) clearTimeout(promptTimer);
});

initialTimer = setTimeout(() => draw(false), 1600);
notify("");
