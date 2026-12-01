import { professions } from "./fortunes.js";
import { createOracle, createShakeDetector, readPreferences } from "./core.js";

const $ = (id) => document.getElementById(id);
const voidElement = $("void");
const stage = $("fortune-stage");
const controls = $("controls");
const dialog = $("profession-dialog");
const select = $("profession");
const motionButton = $("motion");
const oracle = createOracle();
let preferences = { profession: "", asked: false };
let storageNotice = "";
let userDraws = 0;
let lastDraw = -Infinity;
let initialTimer;
let promptTimer;
let motionEnabled = false;
let controlsVisible = false;

function notify(message) {
  $("status").textContent = [message, storageNotice].filter(Boolean).join(" ");
}

try {
  preferences = readPreferences(window.localStorage);
} catch (error) {
  console.warn("Pessimistic Prism could not read saved preferences:", error);
  storageNotice = "Saved preferences are unavailable. Your choices still work for this visit.";
}

function savePreferences() {
  try {
    window.localStorage.setItem("pessimistic-prism", JSON.stringify(preferences));
  } catch (error) {
    console.warn("Pessimistic Prism could not save preferences:", error);
    storageNotice = "Your browser couldn't save this choice. It will last for this visit only.";
  }
  notify("");
}

for (const { id, label } of professions) {
  select.add(new Option(label, id));
}
select.value = preferences.profession;

function revealControls() {
  if (controlsVisible) return;
  controlsVisible = true;
  controls.inert = false;
  controls.classList.add("visible");
  notify("");
}

function openProfessions() {
  clearTimeout(promptTimer);
  if (dialog.open) return;
  select.value = preferences.profession;
  dialog.showModal();
}

function draw(userInitiated = true) {
  const time = performance.now();
  if (dialog.open || document.hidden || time - lastDraw < 1900) return;
  lastDraw = time;
  clearTimeout(initialTimer);
  const result = oracle.draw(preferences.profession);
  $("fortune").textContent = result.text;
  $("provenance").textContent = result.profession ? `A little misery for ${result.profession.label.toLowerCase()}` : "The void has spoken";
  document.body.classList.add("awakened");
  stage.classList.remove("arriving");
  void stage.offsetWidth;
  stage.classList.add("arriving");
  if (userInitiated) {
    userDraws++;
    revealControls();
    if (userDraws >= 3 && !preferences.asked) {
      clearTimeout(promptTimer);
      promptTimer = setTimeout(() => {
        if (!document.hidden) openProfessions();
      }, 2400);
    }
  }
}

voidElement.addEventListener("click", () => draw());
voidElement.addEventListener("keydown", (event) => {
  if (event.key === " " || event.key === "Enter") {
    event.preventDefault();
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
if (typeof Motion?.requestPermission === "function") {
  motionButton.hidden = false;
  $("hint").textContent = "Tap the darkness. Enable shaking to tempt fate hands-free.";
} else if (Motion) {
  startMotion();
} else {
  $("hint").textContent = "Tap the darkness. Space or Enter works too.";
}

motionButton.addEventListener("click", async () => {
  motionButton.disabled = true;
  try {
    const permission = await Motion.requestPermission();
    if (permission === "granted") {
      startMotion();
      motionButton.hidden = true;
      $("hint").textContent = "Shake your phone. Or tap the darkness.";
      notify("Shaking enabled. Hold on to your phone. Misery isn't worth a cracked screen.");
    } else {
      notify("Motion access was denied. Tap the darkness for exactly the same misery.");
    }
  } catch (error) {
    console.warn("Pessimistic Prism could not enable motion:", error);
    notify("Motion access couldn't be enabled. Tap the darkness instead.");
  } finally {
    motionButton.disabled = false;
  }
});

$("profession-button").addEventListener("click", openProfessions);
$("profession-form").addEventListener("submit", (event) => {
  event.preventDefault();
  preferences = { profession: select.value, asked: true };
  savePreferences();
  dialog.close();
  lastDraw = -Infinity;
  draw(false);
  $("profession-button").textContent = preferences.profession ? "Change your daily burden" : "Personalise the misery";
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

if (preferences.profession) $("profession-button").textContent = "Change your daily burden";
initialTimer = setTimeout(() => draw(false), 1600);
setTimeout(revealControls, 4300);
