// Run via node tests/duel-benchmark.cjs. Times below are simulated fight time.
const assert = require("node:assert/strict");
const Duel = require("../combat.js");

function chooseInput({ encounter, player, boss }) {
    const dx = boss.x - player.x;
    const dy = boss.y - player.y;
    const range = Math.hypot(dx, dy);
    const input = range > 60 ? { x: dx / range, y: dy / range } : {};
    if (boss.action === "windup" && boss.duration - boss.t < 0.34) {
        input.guard = encounter === "practice" || boss.duration - boss.t < 0.20;
        return input;
    }
    if (player.counterRemaining > 0) return { ...input, heavy: true };
    const ready = player.action === "idle" || player.action === "guard";
    if (ready && range < 88 && boss.action !== "swing") {
        if (player.combo >= 2 && boss.action === "recover" && player.stamina > 52) {
            input.heavy = true;
        } else {
            input.light = true;
        }
    }
    return input;
}

function play(hz, encounter) {
    const state = Duel.create(encounter);
    const events = {};
    for (let frame = 0; frame < hz * 120 && state.status === "playing"; frame++) {
        Duel.step(state, 1 / hz, chooseInput(state));
        for (const name of state.events) events[name] = (events[name] || 0) + 1;
    }
    assert.equal(state.status, "won", `Expected a victory within 120 seconds at ${hz} Hz`);
    assert.equal(state.boss.hp, 0);
    for (const name of ["sweep", "slam", "light", "heavy", "blocked", "won"]) {
        assert.ok(events[name] > 0, `Missing ${name} at ${hz} Hz`);
    }
    if (encounter === "decisive-battle") assert.ok(events.counter > 0);
    return { seconds: state.elapsed, health: state.player.hp, events };
}

for (const encounter of ["practice", "decisive-battle"]) {
    for (const hz of [30, 60, 120]) {
        const run = play(hz, encounter);
        assert.deepEqual(play(hz, encounter), run, `Repeated run diverged at ${hz} Hz`);
        console.log(`${encounter} ${hz} Hz: won in ${run.seconds.toFixed(2)} simulated seconds; ${run.events.blocked} blocks; ${run.events.counter || 0} counters; ${run.health} HP left.`);
    }
}
