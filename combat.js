// Deterministic arena simulation. Coordinates are world units, time is seconds.
(function (root) {
  "use strict";

  const bounds = { left: 82, right: 878, top: 72, bottom: 468 };
  const geometry = {
    sweep: { range: 112, arc: 3.65, windup: 0.77, swing: 0.17, recover: 0.77, damage: 20, guardCost: 18 },
    slam: { range: 150, arc: 1.28, windup: 1.00, swing: 0.16, recover: 1.09, damage: 31, guardCost: 34 }
  };
  // Windmill smash reaches all the way around the Chieftain in Decisive Battle.
  const chieftainGeometry = {
    sweep: { ...geometry.sweep, arc: Math.PI * 2 },
    slam: geometry.slam
  };
  const light = { duration: 0.34, hit: 0.115, range: 85, arc: 2.35, damage: 10, cost: 0, lunge: 15 };
  // A heavy attack cashes out the current chain. Longer finishers leave a commitment window.
  const finishers = [
    { duration: 0.60, hit: 0.29, range: 96, arc: 1.95, damage: 18, cost: 10, lunge: 23 },
    { duration: 0.47, hit: 0.20, range: 107, arc: 2.30, damage: 24, cost: 12, lunge: 27 },
    { duration: 0.79, hit: 0.37, range: 117, arc: 2.85, damage: 37, cost: 18, lunge: 34 }
  ];
  // The counter timing and damage here are tuned for this handheld recreation.
  const counter = { kind: "counter", duration: 0.48, hit: 0.13, range: 105, arc: 2.25, damage: 32, cost: 0, lunge: 29 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const direction = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
  const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

  function create(encounter = "practice") {
    const decisive = encounter === "decisive-battle";
    return {
      encounter: decisive ? encounter : "practice",
      geometry: decisive ? chieftainGeometry : geometry,
      player: {
        x: 367, y: 287, angle: 0, hp: 100, maxHp: 100, stamina: 100, maxStamina: 100,
        action: "idle", t: 0, duration: 0, combo: 0, chainRemaining: 0, regenDelay: 0,
        strike: null, hit: false, evadeAngle: 0, counterRemaining: 0
      },
      boss: {
        x: 578, y: 258, angle: Math.PI, hp: 410, maxHp: 410,
        action: "chase", t: 0, duration: 0, move: "sweep", sequence: 0, hit: false
      },
      status: "playing", elapsed: 0, locked: true, events: [], effects: [],
      hitstop: 0, buffer: null
    };
  }

  function act(actor, name, duration = 0) {
    actor.action = name;
    actor.t = 0;
    actor.duration = duration;
  }

  function move(actor, dx, dy) {
    actor.x = clamp(actor.x + dx, bounds.left, bounds.right);
    actor.y = clamp(actor.y + dy, bounds.top, bounds.bottom);
  }

  function advance(actor, angle, amount) {
    move(actor, Math.cos(angle) * amount, Math.sin(angle) * amount);
  }

  function inside(attacker, target, range, arc) {
    const diff = direction(attacker, target) - attacker.angle;
    return distance(attacker, target) <= range && Math.cos(diff) >= Math.cos(arc / 2);
  }

  function effect(s, kind, actor, life, angle = actor.angle) {
    s.effects.push({ kind, x: actor.x, y: actor.y, t: 0, life, angle });
  }

  function spend(p, amount) {
    p.stamina = Math.max(0, p.stamina - amount);
    p.regenDelay = 0.48;
  }

  function consume(s, input) {
    const p = s.player;
    const cmd = s.buffer.action;
    s.buffer = null;
    const moving = Math.hypot(input.x, input.y) > 0.08;
    if (cmd === "dodge") {
      if (p.stamina < 23) return;
      spend(p, 23);
      p.evadeAngle = moving ? Math.atan2(input.y, input.x) : p.angle + Math.PI;
      act(p, "dodge", 0.39);
      effect(s, "dodge", p, 0.27, p.evadeAngle);
    } else {
      const heavy = cmd === "heavy";
      const followup = p.counterRemaining > 0;
      const strike = heavy ? (followup ? counter : finishers[p.combo]) : light;
      if (p.stamina < strike.cost) return;
      if (s.locked) p.angle = direction(p, s.boss);
      else if (moving) p.angle = Math.atan2(input.y, input.x);
      if (strike.cost > 0) spend(p, strike.cost);
      if (followup) {
        p.counterRemaining = 0;
        s.events.push(heavy ? "counter" : "swiftAttack");
      }
      p.combo = heavy ? 0 : (followup ? 2 : Math.min(2, p.combo + 1));
      p.chainRemaining = heavy ? 0 : strike.duration + 0.68;
      p.strike = strike;
      p.hit = false;
      act(p, cmd, strike.duration);
    }
    s.events.push(cmd);
  }

  function hitBoss(s) {
    const p = s.player;
    const b = s.boss;
    const strike = p.strike;
    p.hit = true;
    effect(s, "slash", p, 0.2);
    if (!inside(p, b, strike.range, strike.arc)) return;
    b.hp = Math.max(0, b.hp - strike.damage);
    s.hitstop = p.action === "heavy" ? 0.054 : 0.030;
    s.events.push("bossHit");
    effect(s, "hit", b, 0.27, p.angle);
    if (b.hp === 0) {
      s.status = "won";
      s.events.push("won");
    }
  }

  function hitPlayer(s) {
    const p = s.player;
    const b = s.boss;
    const attack = s.geometry[b.move];
    if (b.hit || !inside(b, p, attack.range, attack.arc)) return;
    if (p.action === "dodge" && p.t >= 0.015 && p.t <= 0.29) {
      b.hit = true;
      s.events.push("evaded");
      return;
    }
    b.hit = true;
    const facing = Math.cos(direction(p, b) - p.angle) > -0.10;
    if (p.action === "guard" && facing) {
      if (p.stamina >= attack.guardCost) {
        spend(p, attack.guardCost);
        advance(p, direction(b, p), 9);
        s.hitstop = 0.035;
        s.events.push("blocked");
        if (s.encounter === "decisive-battle" && p.t <= 0.23) {
          p.counterRemaining = 0.70;
          s.events.push("perfectGuard");
        }
        effect(s, "block", p, 0.29);
        return;
      }
      spend(p, p.stamina);
      s.events.push("guardBreak");
      effect(s, "break", p, 0.35);
    }
    p.hp = Math.max(0, p.hp - attack.damage);
    p.combo = 0;
    p.counterRemaining = 0;
    s.buffer = null;
    act(p, "hurt", 0.34);
    advance(p, direction(b, p), 22);
    effect(s, "hit", p, 0.24, b.angle);
    s.events.push("playerHit");
    s.hitstop = 0.05;
    if (p.hp === 0) {
      s.status = "lost";
      s.events.push("lost");
    }
  }

  function updatePlayer(s, dt, input) {
    const p = s.player;
    p.t += dt;
    p.counterRemaining = Math.max(0, p.counterRemaining - dt);
    p.chainRemaining = Math.max(0, p.chainRemaining - dt);
    if (!p.chainRemaining) p.combo = 0;
    p.regenDelay = Math.max(0, p.regenDelay - dt);
    if (!p.regenDelay) {
      const regen = p.action === "guard" ? 7 : 22;
      p.stamina = Math.min(p.maxStamina, p.stamina + regen * dt);
    }
    if (p.action === "light" || p.action === "heavy") {
      const start = Math.max(0, p.t - dt);
      const lungeTime = Math.max(0, Math.min(p.t, p.strike.hit) - start);
      advance(p, p.angle, p.strike.lunge * lungeTime / p.strike.hit);
      if (!p.hit && p.t >= p.strike.hit) hitBoss(s);
    } else if (p.action === "dodge") {
      advance(p, p.evadeAngle, dt * (p.t < 0.26 ? 405 : 105));
    }
    if (p.duration > 0 && p.t >= p.duration) act(p, "idle");
    if (p.action === "idle" || p.action === "guard") {
      const guarding = !!input.guard;
      if (p.action !== (guarding ? "guard" : "idle")) act(p, guarding ? "guard" : "idle");
      if (s.locked) p.angle = direction(p, s.boss);
      else if (Math.hypot(input.x, input.y) > 0.08) p.angle = Math.atan2(input.y, input.x);
      if (s.buffer) consume(s, input);
      if (p.action === "idle" || p.action === "guard") {
        const speed = guarding ? 67 : 158;
        move(p, input.x * speed * dt, input.y * speed * dt);
      }
    }
    if (s.buffer) {
      s.buffer.time -= dt;
      if (s.buffer.time <= 0) s.buffer = null;
    }
  }

  function updateBoss(s, dt) {
    const b = s.boss;
    const p = s.player;
    b.t += dt;
    const moveDef = s.geometry[b.move];
    if (b.action === "chase") {
      b.angle = direction(b, p);
      if (distance(b, p) <= moveDef.range - 22) {
        b.hit = false;
        act(b, "windup", moveDef.windup);
        s.events.push("windup");
      } else {
        advance(b, b.angle, dt * 105);
      }
    } else if (b.action === "windup" && b.t >= b.duration) {
      act(b, "swing", moveDef.swing);
      s.events.push(b.move);
      hitPlayer(s);
    } else if (b.action === "swing") {
      hitPlayer(s);
      if (b.t >= b.duration) act(b, "recover", moveDef.recover);
    } else if (b.action === "recover" && b.t >= b.duration) {
      b.sequence++;
      b.move = b.sequence % 2 ? "slam" : "sweep";
      act(b, "chase");
    }
  }

  function separateActors(s) {
    const b = s.boss;
    const p = s.player;
    const d = distance(b, p);
    if (d >= 39) return;
    const angle = d < 0.001 ? b.angle : direction(b, p);
    // Push against the arena boundary as well, so rolling into a corner remains recoverable.
    advance(p, angle, 39 - d);
    const remaining = 39 - distance(b, p);
    if (remaining > 0) advance(b, angle + Math.PI, remaining);
  }

  function step(s, dt, input = {}) {
    s.events.length = 0;
    if (s.status !== "playing" || !Number.isFinite(dt) || dt <= 0) return s;
    const x = Number.isFinite(input.x) ? input.x : 0;
    const y = Number.isFinite(input.y) ? input.y : 0;
    const magnitude = Math.max(1, Math.hypot(x, y));
    const axes = { x: x / magnitude, y: y / magnitude, guard: input.guard };
    if (input.lock) s.locked = !s.locked;
    const action = input.dodge ? "dodge" : input.heavy ? "heavy" : input.light ? "light" : "";
    if (action) s.buffer = { action, time: 0.20 };
    let remaining = Math.min(0.12, dt);
    while (remaining > 1e-7 && s.status === "playing") {
      const slice = Math.min(remaining, 1 / 120);
      remaining -= slice;
      s.elapsed += slice;
      for (const fx of s.effects) fx.t += slice;
      s.effects = s.effects.filter(fx => fx.t < fx.life);
      if (s.hitstop > 0) {
        s.hitstop = Math.max(0, s.hitstop - slice);
        continue;
      }
      updatePlayer(s, slice, axes);
      if (s.status === "playing") {
        updateBoss(s, slice);
        separateActors(s);
      }
    }
    return s;
  }

  const api = { create, step, bounds, geometry };
  root.Duel = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
