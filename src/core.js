import { general, professions } from "./fortunes.js";

export function createOracle(random = Math.random) {
  const bags = new Map();
  let lastText;
  let lastWasProfessional = false;
  let lastProfession = "";
  let professionCursor = 0;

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
    draw(professionIds = [], includeGeneral = true) {
      const ids = typeof professionIds === "string" ? [professionIds] : professionIds;
      const selected = professions.filter(({ id }) => ids.includes(id));
      const key = selected.map(({ id }) => id).join(",");
      const changed = key !== lastProfession;
      if (changed) professionCursor = 0;
      const profession = selected[professionCursor % selected.length];
      const professional = Boolean(profession) &&
        (!includeGeneral || changed || !lastWasProfessional || random() < 0.55);
      lastText = professional
        ? take(profession.id, profession.fortunes)
        : take("general", general);
      lastWasProfessional = professional;
      lastProfession = key;
      if (professional) professionCursor++;
      return { text: lastText, profession: professional ? profession : null };
    }
  };
}

export function createShakeDetector(onShake, {
  threshold = 5,
  cooldown = 2000,
  windowMs = 850,
  minGap = 90,
  maxGap = 250,
  onImpulse = () => {},
  now = () => performance.now()
} = {}) {
  let previous;
  let previousAt;
  let lastImpulse = -Infinity;
  let lastShake = -Infinity;
  let impulses = 0;
  let anchor;

  return {
    reset() {
      previous = undefined;
      previousAt = undefined;
      lastImpulse = -Infinity;
      impulses = 0;
      anchor = undefined;
    },
    sample(acceleration) {
      if (!acceleration || !["x", "y", "z"].every((axis) => Number.isFinite(acceleration[axis]))) return;
      const time = now();
      const prior = previous;
      const gap = time - previousAt;
      previous = acceleration;
      previousAt = time;
      if (!prior || gap > maxGap) {
        anchor = acceleration;
        return;
      }
      const delta = Math.hypot(
        acceleration.x - anchor.x,
        acceleration.y - anchor.y,
        acceleration.z - anchor.z
      );
      if (delta < threshold || time - lastImpulse < minGap) return;
      anchor = acceleration;
      onImpulse(delta);
      if (time - lastShake < cooldown) return;
      impulses = time - lastImpulse <= windowMs ? impulses + 1 : 1;
      lastImpulse = time;
      if (impulses >= 2) {
        impulses = 0;
        lastShake = time;
        onShake(delta);
      }
    }
  };
}

export function readPreferences(storage) {
  const raw = storage.getItem("pessimistic-prism");
  if (!raw) return { professions: [], asked: false, includeGeneral: true };
  const value = JSON.parse(raw);
  const ids = value?.professions ?? (typeof value?.profession === "string"
    ? (value.profession ? [value.profession] : []) : null);
  if (!value || typeof value !== "object" || typeof value.asked !== "boolean" ||
      !Array.isArray(ids) || !ids.every((id) => professions.some((p) => p.id === id)) ||
      (value.includeGeneral !== undefined && typeof value.includeGeneral !== "boolean")) {
    throw new Error("Invalid saved preferences");
  }
  return { professions: [...new Set(ids)], asked: value.asked, includeGeneral: value.includeGeneral ?? true };
}
