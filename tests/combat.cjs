// Run with node tests/combat.cjs from the source bundle.
const assert = require("node:assert/strict");
const Duel = require("../combat.js");
const dt = 1 / 60;

function advance(state, seconds, input = {}) {
    for (let frame = 0; frame < Math.round(seconds / dt); frame++) {
        Duel.step(state, dt, input);
    }
}

const idle = Duel.create();
advance(idle, 90);
assert.equal(idle.status, "lost", "The boss can reach and defeat an idle player");
assert.equal(idle.player.hp, 0);

const active = Duel.create();
const start = { x: active.player.x, y: active.player.y };
advance(active, 0.15, { y: -1 });
assert.ok(active.player.y < start.y);
Duel.step(active, dt, { dodge: true, x: 1 });
assert.ok(active.player.stamina < active.player.maxStamina);
assert.equal(active.player.action, "dodge");

const duel = Duel.create();
duel.player.x = duel.boss.x - 42;
duel.player.y = duel.boss.y;
duel.player.angle = 0;
duel.boss.hp = 1;
Duel.step(duel, dt, { light: true });
advance(duel, 0.6);
assert.equal(duel.status, "won", "A hit at sword range finishes a wounded boss");

const fresh = Duel.create();
assert.equal(fresh.status, "playing");
assert.equal(fresh.player.hp, fresh.player.maxHp);
assert.equal(fresh.boss.hp, fresh.boss.maxHp);

// Two nearby openings give distinct commitment and damage for the two finishers.
function measureFinisher(lights) {
    const state = Duel.create();
    state.player.x = state.boss.x - 45;
    state.player.y = state.boss.y;
    state.boss.action = "recover";
    state.boss.duration = 10;
    for (let i = 0; i < lights; i++) {
        Duel.step(state, dt, { light: true });
        advance(state, 0.4);
    }
    const before = state.boss.hp;
    Duel.step(state, dt, { heavy: true });
    const duration = state.player.duration;
    advance(state, 1);
    return { damage: before - state.boss.hp, duration };
}
const quick = measureFinisher(1);
const committed = measureFinisher(2);
assert.ok(quick.damage > 0 && committed.damage > quick.damage);
assert.ok(committed.duration > quick.duration);

const shield = Duel.create();
advance(shield, 2.1, { guard: true });
assert.equal(shield.player.hp, shield.player.maxHp);
assert.ok(shield.player.stamina < shield.player.maxStamina);

console.log("PASS: movement, dodge cost, guard, combo timing and damage, boss pursuit, victory, defeat, restart");
