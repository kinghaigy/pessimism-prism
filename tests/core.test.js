import test from "node:test";
import assert from "node:assert/strict";
import { createOracle, createShakeDetector, readPreferences } from "../src/core.js";
import { general, professions } from "../src/fortunes.js";

test("general fortunes exhaust the bag before repeating, including across refills", () => {
  const oracle = createOracle(() => 0.4);
  const cycle = () => Array.from({ length: general.length }, () => oracle.draw().text);
  const first = cycle();
  const second = cycle();
  assert.equal(new Set(first).size, general.length);
  assert.equal(new Set(second).size, general.length);
  assert.notEqual(first.at(-1), second[0]);
  assert.ok(first.every((text) => general.includes(text)));
});

test("every profession has a working, non-repeating bag and switching targets the new job", () => {
  const oracle = createOracle(() => 0);
  for (const profession of professions) {
    const results = Array.from({ length: profession.fortunes.length }, () => oracle.draw(profession.id));
    assert.ok(results.every((result) => result.profession === profession && profession.fortunes.includes(result.text)));
    assert.equal(new Set(results.map(({ text }) => text)).size, profession.fortunes.length);
    assert.notEqual(oracle.draw(profession.id).text, results.at(-1).text);
  }
});

test("personalised fortunes mix with general ones and turning personalisation off restores general", () => {
  const oracle = createOracle(() => 0.99);
  assert.equal(oracle.draw("teacher").profession.id, "teacher");
  assert.equal(oracle.draw("teacher").profession, null);
  assert.equal(oracle.draw("teacher").profession.id, "teacher");
  assert.equal(oracle.draw("").profession, null);
  assert.equal(oracle.draw("unknown").profession, null);
});

test("motion needs repeated impulses, debounces a shake and recovers after cooldown", () => {
  let time = 0;
  let shakes = 0;
  const detector = createShakeDetector(() => shakes++, { now: () => time });
  const sample = (x, elapsed = 110) => {
    time += elapsed;
    detector.sample({ x, y: 0, z: 9.8 });
  };
  sample(0);
  sample(20);
  assert.equal(shakes, 0, "a single bump is not a shake");
  sample(-20);
  sample(20);
  assert.equal(shakes, 1);
  for (let i = 0; i < 10; i++) sample(i % 2 ? 20 : -20);
  assert.equal(shakes, 1, "continuous movement is debounced");
  sample(0, 2200);
  sample(20);
  sample(-20);
  sample(20);
  assert.equal(shakes, 2);
});

test("motion rejects unavailable axes, gentle movement, stale samples and isolated bumps", () => {
  let time = 0;
  let shakes = 0;
  const detector = createShakeDetector(() => shakes++, { now: () => time });
  for (const value of [null, {}, { x: null, y: null, z: null }, { x: NaN, y: 0, z: 0 }]) detector.sample(value);
  for (let i = 0; i < 30; i++) {
    time += 100;
    detector.sample({ x: Math.sin(i), y: 0, z: 9.8 });
  }
  for (let i = 0; i < 6; i++) {
    time += 1000;
    detector.sample({ x: i % 2 ? 30 : -30, y: 0, z: 0 });
  }
  assert.equal(shakes, 0);
});

test("reset discards partial movement when returning from a background tab or dialog", () => {
  let time = 0;
  let shakes = 0;
  const detector = createShakeDetector(() => shakes++, { now: () => time });
  for (const x of [0, 20]) {
    time += 100;
    detector.sample({ x, y: 0, z: 0 });
  }
  detector.reset();
  time += 100;
  detector.sample({ x: 20, y: 0, z: 0 });
  assert.equal(shakes, 0);
});

test("preferences accept valid choices and expose corrupt, obsolete or blocked storage to the UI", () => {
  const storage = (value) => ({ getItem: () => value });
  assert.deepEqual(readPreferences(storage(null)), { professions: [], asked: false, includeGeneral: true });
  assert.deepEqual(readPreferences(storage('{"profession":"teacher","asked":true}')), { professions: ["teacher"], asked: true, includeGeneral: true });
  assert.deepEqual(readPreferences(storage('{"professions":["teacher","electrician","teacher"],"asked":true}')),
    { professions: ["teacher", "electrician"], asked: true, includeGeneral: true });
  assert.deepEqual(readPreferences(storage('{"professions":["parent"],"asked":true,"includeGeneral":false}')),
    { professions: ["parent"], asked: true, includeGeneral: false });
  for (const value of ["null", "{broken", "[]", '{"profession":"ghost","asked":true}', '{"profession":"teacher","asked":"yes"}']) {
    assert.throws(() => readPreferences(storage(value)));
  }
  assert.throws(() => readPreferences({ getItem() { throw new Error("blocked"); } }), /blocked/);
});

test("general misery blends with every new source and can be disabled or restored", () => {
  for (const id of ["parent", "christmas-inlaws", "farmer"]) {
    const oracle = createOracle(() => 0.99);
    assert.equal(oracle.draw([id], true).profession.id, id);
    assert.equal(oracle.draw([id], true).profession, null);
    for (let i = 0; i < 4; i++) assert.equal(oracle.draw([id], false).profession.id, id);
    assert.equal(oracle.draw([id], true).profession, null);
  }
  assert.equal(createOracle().draw([], false).profession, null, "empty selection still provides a fortune");
});

test("multiple professions rotate through selected jobs and still include general predictions", () => {
  const oracle = createOracle(() => 0.99);
  const ids = ["teacher", "electrician"];
  assert.equal(oracle.draw(ids).profession.id, "teacher");
  assert.equal(oracle.draw(ids).profession, null);
  assert.equal(oracle.draw(ids).profession.id, "electrician");
  assert.equal(oracle.draw(ids).profession, null);
  assert.equal(oracle.draw(ids).profession.id, "teacher");
});

test("gentle movement accumulates across high-frequency samples", () => {
  let time = 0;
  let shakes = 0;
  const detector = createShakeDetector(() => shakes++, { now: () => time });
  for (const x of [0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5, -6]) {
    time += 25;
    detector.sample({ x, y: 0, z: 0 });
  }
  assert.equal(shakes, 1);
});
