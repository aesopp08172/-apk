// Checks distinct attack footprints and guard follow-ups for the two encounter rulesets.
const assert = require("node:assert/strict");
const Duel = require("../combat.js");

function advance(state, frames, input = {}) {
    const events = [];
    for (let i = 0; i < frames; i++) {
        Duel.step(state, 1 / 120, input);
        events.push(...state.events);
    }
    return events;
}

function incoming(encounter, distance = 60, delay = 0.16) {
    const state = Duel.create(encounter);
    const b = state.boss;
    state.player.x = b.x - distance;
    state.player.y = b.y;
    b.action = "windup";
    b.angle = 0; // Aim away from the player.
    b.duration = delay;
    return state;
}

const practice = incoming("practice");
assert.equal(practice.geometry.sweep.arc, Duel.geometry.sweep.arc);
assert.ok(!advance(practice, 32).includes("playerHit"));

const chieftain = incoming("decisive-battle");
assert.equal(chieftain.geometry.sweep.arc, 2 * Math.PI);
assert.ok(advance(chieftain, 32).includes("playerHit"));
const outside = incoming("decisive-battle", chieftain.geometry.sweep.range + 10);
assert.ok(!advance(outside, 32).includes("playerHit"));
const overhead = incoming("decisive-battle");
overhead.boss.move = "slam";
assert.ok(!advance(overhead, 32).includes("playerHit"));

const early = incoming("decisive-battle", 60, 0.65);
const earlyEvents = advance(early, 80, { guard: true });
assert.ok(earlyEvents.includes("blocked") && !earlyEvents.includes("perfectGuard"));
assert.equal(early.player.counterRemaining, 0);

function perfectGuard() {
    const state = incoming("decisive-battle");
    const events = advance(state, 30, { guard: true });
    assert.ok(events.includes("perfectGuard"));
    assert.equal(state.player.hp, state.player.maxHp);
    return state;
}

const heavy = perfectGuard();
assert.ok(advance(heavy, 1, { heavy: true }).includes("counter"));
assert.equal(heavy.player.strike.kind, "counter");
assert.equal(heavy.player.counterRemaining, 0);
advance(heavy, 22);
assert.ok(heavy.boss.hp < heavy.boss.maxHp);

const light = perfectGuard();
assert.ok(advance(light, 1, { light: true }).includes("swiftAttack"));
assert.equal(light.player.combo, 2);

const expired = perfectGuard();
advance(expired, 90);
assert.equal(expired.player.counterRemaining, 0);
assert.ok(!advance(expired, 1, { heavy: true }).includes("counter"));
console.log("PASS: chieftain spin and slam, practice arc, late and early guards, counter and normal follow-ups, expiry");
