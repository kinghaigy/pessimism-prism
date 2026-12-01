import { general, professions } from "./fortunes.js";

export function createOracle(random = Math.random) {
  const bags = new Map();
  let lastText;
  let lastWasProfessional = false;
  let lastProfession = "";

  function take(key, entries) {
    let bag = bags.get(key);
    if (!bag?.length) {
      bag = [...entries];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.length > 1 && bag.at(-1) === lastText) {
        [bag[0], bag[bag.length - 1]] = [bag.at(-1), bag[0]];
      }
      bags.set(key, bag);
    }
    return bag.pop();
  }

  return {
    draw(professionId = "") {
      const profession = professions.find(({ id }) => id === professionId);
      const changed = professionId !== lastProfession;
      const professional = Boolean(profession) &&
        (changed || !lastWasProfessional || random() < 0.55);
      lastText = professional
        ? take(profession.id, profession.fortunes)
        : take("general", general);
      lastWasProfessional = professional;
      lastProfession = professionId;
      return { text: lastText, profession: professional ? profession : null };
    }
  };
}

export function createShakeDetector(onShake, {
  threshold = 13,
  cooldown = 2000,
  windowMs = 850,
  minGap = 90,
  maxGap = 250,
  now = () => performance.now()
} = {}) {
  let previous;
  let previousAt;
  let lastImpulse = -Infinity;
  let lastShake = -Infinity;
  let impulses = 0;

  return {
    reset() {
      previous = undefined;
      previousAt = undefined;
      lastImpulse = -Infinity;
      impulses = 0;
    },
    sample(acceleration) {
      if (!acceleration || !["x", "y", "z"].every((axis) => Number.isFinite(acceleration[axis]))) return;
      const time = now();
      const prior = previous;
      const gap = time - previousAt;
      previous = acceleration;
      previousAt = time;
      if (!prior || gap > maxGap || time - lastShake < cooldown) return;
      const delta = Math.hypot(
        acceleration.x - prior.x,
        acceleration.y - prior.y,
        acceleration.z - prior.z
      );
      if (delta < threshold || time - lastImpulse < minGap) return;
      impulses = time - lastImpulse <= windowMs ? impulses + 1 : 1;
      lastImpulse = time;
      if (impulses >= 3) {
        impulses = 0;
        lastShake = time;
        onShake();
      }
    }
  };
}

export function readPreferences(storage) {
  const raw = storage.getItem("pessimistic-prism");
  if (!raw) return { profession: "", asked: false };
  const value = JSON.parse(raw);
  if (!value || typeof value !== "object" || typeof value.asked !== "boolean" ||
      typeof value.profession !== "string" ||
      (value.profession !== "" && !professions.some(({ id }) => id === value.profession))) {
    throw new Error("Invalid saved preferences");
  }
  return { profession: value.profession, asked: value.asked };
}
