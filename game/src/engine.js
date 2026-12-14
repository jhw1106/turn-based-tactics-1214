// EMBER BANNER — pure tactics engine: board, pathfinding, combat, enemy AI.
// No DOM here, so the same code is bot-play-tested headlessly in Node.
(function (root) {
  'use strict';
  var DATA = root.EMBER_DATA ||
    (typeof require !== 'undefined' ? require('./data.js') : null);
  var W = DATA.W, H = DATA.H;

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var uid = 1;
  function makeUnit(cls, side, x, y, level, name) {
    var c = DATA.CLASSES[cls];
    var lv = level || 1;
    var bonus = lv - 1;
    return {
      id: uid++, cls: cls, side: side, x: x, y: y,
      name: name || c.name, level: lv, xp: 0,
      maxHp: c.hp + bonus * 2, hp: c.hp + bonus * 2,
      atk: c.atk + bonus, def: c.def + Math.floor(bonus / 2),
      spd: c.spd + Math.floor(bonus / 3),
      move: c.move, range: c.range.slice(), crit: c.crit,
      weapon: c.weapon, skill: c.skill, acted: false, movedTiles: 0,
      alive: true, boss: cls === 'warlord'
    };
  }

  function newBattle(chapterIdx, seed, carried, opts) {
    opts = opts || {};
    var ch = DATA.CHAPTERS[chapterIdx];
    var grid = ch.map.map(function (row) { return row.split(''); });
    var units = [];
    ch.players.forEach(function (p) {
      var u = makeUnit(p[0], 'player', p[1], p[2], 1, DATA.PLAYER_NAMES[p[0]]);
      if (carried && carried[p[0]]) { // campaign carry-over: level + wounds
        var c = carried[p[0]];
        var fresh = makeUnit(p[0], 'player', p[1], p[2], c.level, u.name);
        fresh.xp = c.xp;
        fresh.hp = Math.max(1, Math.min(fresh.maxHp, c.hp + 10));
        u = fresh;
      }
      units.push(u);
    });
    ch.enemies.forEach(function (e, i) {
      var lv = 1 + (e[0] === 'warlord' ? 2 : 0);
      var u = makeUnit(e[0], 'enemy', e[1], e[2], lv,
        DATA.CLASSES[e[0]].name + (e[0] === 'warlord' ? ' Vesskar' : ' ' + (i + 1)));
      if (opts.hard) { u.atk += 2; u.maxHp += 4; u.hp += 4; }
      units.push(u);
    });
    return {
      chapter: chapterIdx, title: ch.title, objective: ch.objective,
      kind: ch.kind, intro: ch.intro, grid: grid, units: units,
      hard: !!opts.hard, reinforcements: ch.reinforcements || null,
      turn: 1, phase: 'player', over: null, // null | 'victory' | 'defeat'
      rng: mulberry32(seed || 1), log: [], kills: 0, losses: 0
    };
  }

  function inBounds(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
  function terrainAt(st, x, y) { return DATA.TERRAIN[st.grid[y][x]]; }
  function unitAt(st, x, y) {
    for (var i = 0; i < st.units.length; i++) {
      var u = st.units[i];
      if (u.alive && u.x === x && u.y === y) return u;
    }
    return null;
  }
  function dist(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
  function aliveUnits(st, side) {
    return st.units.filter(function (u) {
      return u.alive && (!side || u.side === side);
    });
  }

  // Dijkstra over movement costs. Enemies block; allies can be passed
  // through but not stopped on. Returns Map key "x,y" -> {cost, prev}.
  function reachable(st, unit) {
    var key = function (x, y) { return x + ',' + y; };
    var best = new Map();
    var open = [{ x: unit.x, y: unit.y, cost: 0 }];
    best.set(key(unit.x, unit.y), { cost: 0, prev: null });
    var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (open.length) {
      var bi = 0;
      for (var i = 1; i < open.length; i++) {
        if (open[i].cost < open[bi].cost) bi = i;
      }
      var cur = open.splice(bi, 1)[0];
      if (cur.cost > best.get(key(cur.x, cur.y)).cost) continue;
      for (var d = 0; d < 4; d++) {
        var nx = cur.x + DIRS[d][0], ny = cur.y + DIRS[d][1];
        if (!inBounds(nx, ny)) continue;
        var t = terrainAt(st, nx, ny);
        if (t.move >= 99) continue;
        var occ = unitAt(st, nx, ny);
        if (occ && occ.side !== unit.side) continue; // enemy blocks
        var nc = cur.cost + t.move;
        if (nc > unit.move) continue;
        var k = key(nx, ny);
        if (!best.has(k) || nc < best.get(k).cost) {
          best.set(k, { cost: nc, prev: key(cur.x, cur.y) });
          open.push({ x: nx, y: ny, cost: nc });
        }
      }
    }
    // Cannot end on an occupied tile (other than own start).
    best.forEach(function (v, k) {
      var p = k.split(','), x = +p[0], y = +p[1];
      var occ = unitAt(st, x, y);
      if (occ && occ.id !== unit.id) best.delete(k);
    });
    return best;
  }

  function pathTo(reach, x, y) {
    var path = [], k = x + ',' + y;
    while (k) {
      var p = k.split(',');
      path.unshift({ x: +p[0], y: +p[1] });
      var node = reach.get(k);
      k = node ? node.prev : null;
    }
    return path;
  }

  // Effective attack range, honouring the archer's High Ground skill.
  function effRange(st, unit, atX, atY) {
    var r = unit.range.slice();
    if (unit.cls === 'archer' && st.grid[atY][atX] === 'h') r[1] += 1;
    return r;
  }

  // Tiles a unit could attack from a given position (for range overlays).
  function attackTilesFrom(st, unit, x, y) {
    var r = effRange(st, unit, x, y), out = [];
    for (var ty = 0; ty < H; ty++) for (var tx = 0; tx < W; tx++) {
      var d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d >= r[0] && d <= r[1]) out.push({ x: tx, y: ty });
    }
    return out;
  }

  // Full danger zone: every tile any living enemy could strike next phase.
  function dangerTiles(st, side) {
    var foe = side === 'player' ? 'enemy' : 'player';
    var set = new Set();
    aliveUnits(st, foe).forEach(function (u) {
      reachable(st, u).forEach(function (v, k) {
        var p = k.split(',');
        attackTilesFrom(st, u, +p[0], +p[1]).forEach(function (t) {
          set.add(t.x + ',' + t.y);
        });
      });
    });
    return set;
  }

  function triangleBonus(att, def) {
    if (DATA.TRIANGLE[att.weapon] === def.weapon) return 1;
    if (DATA.TRIANGLE[def.weapon] === att.weapon) return -1;
    return 0;
  }

  // Combat forecast: exactly what the UI shows before you commit.
  // fromX/fromY = where the attacker will stand (defaults to current tile).
  function forecast(st, att, def, fromX, fromY) {
    var ax = fromX === undefined ? att.x : fromX;
    var ay = fromY === undefined ? att.y : fromY;
    var tri = triangleBonus(att, def);
    var moved = Math.abs(ax - att.x) + Math.abs(ay - att.y);
    var atk = att.atk + tri * 2;
    if (att.cls === 'lancer' && moved >= 3) atk += 3;          // Charge
    if (att.cls === 'archer' && st.grid[ay][ax] === 'h') atk += 2;
    if (att.boss && att.hp <= att.maxHp / 2) atk += 3;         // enrage
    var defArmour = def.def;
    if (att.weapon === 'tome') defArmour = Math.floor(defArmour / 2);
    var terr = terrainAt(st, def.x, def.y);
    var dmg = Math.max(0, atk - defArmour - terr.def);
    if (def.cls === 'knight' && def.movedTiles === 0) dmg = Math.max(0, dmg - 2);
    // Warlord dread aura: attackers standing beside him hit softer.
    var aura = aliveUnits(st, def.side).some(function (u) {
      return u.boss && Math.abs(u.x - ax) + Math.abs(u.y - ay) === 1;
    });
    if (aura && att.side !== def.side) dmg = Math.max(0, dmg - 2);
    var hit = 88 + (att.spd - def.spd) * 2 + tri * 10 - terr.avo;
    hit = Math.max(35, Math.min(100, hit));
    var crit = att.crit;
    if (att.cls === 'rogue') {
      var flanked = aliveUnits(st, att.side).some(function (u) {
        return u.id !== att.id && dist(u, def) === 1;
      });
      if (flanked) crit *= 2;
    }
    // Counterattack if defender's range covers the attacker.
    var dr = effRange(st, def, def.x, def.y);
    var d = Math.abs(def.x - ax) + Math.abs(def.y - ay);
    var canCounter = def.weapon !== 'staff' && d >= dr[0] && d <= dr[1];
    var counter = null;
    if (canCounter) {
      var cAtk = def.atk - tri * 2;
      if (def.boss && def.hp <= def.maxHp / 2) cAtk += 3;
      var aArmour = att.def;
      if (def.weapon === 'tome') aArmour = Math.floor(aArmour / 2);
      var aTerr = terrainAt(st, ax, ay);
      var cDmg = Math.max(0, cAtk - aArmour - aTerr.def);
      var cHit = Math.max(35, Math.min(100,
        88 + (def.spd - att.spd) * 2 - tri * 10 - aTerr.avo));
      counter = { dmg: cDmg, hit: cHit, crit: def.crit };
    }
    // Follow-up strike when much faster (classic tactics rule).
    var doubles = att.spd >= def.spd + 4;
    return {
      dmg: dmg, hit: hit, crit: crit, doubles: doubles,
      counter: counter, tri: tri, lethal: dmg * (doubles ? 2 : 1) >= def.hp
    };
  }

  function log(st, msg) {
    st.log.unshift(msg);
    if (st.log.length > 40) st.log.pop();
  }

  function gainXp(st, unit, amount, events) {
    if (unit.side !== 'player') return;
    unit.xp += amount;
    while (unit.xp >= 100) {
      unit.xp -= 100;
      unit.level++;
      unit.maxHp += 2; unit.hp = Math.min(unit.maxHp, unit.hp + 4);
      unit.atk += 1;
      if (unit.level % 2 === 0) unit.def += 1; else unit.spd += 1;
      log(st, unit.name + ' reached level ' + unit.level + '!');
      events.push({ type: 'levelup', unit: unit.id, x: unit.x, y: unit.y });
    }
  }

  function strike(st, att, def, fc, events, isCounter) {
    var roll = st.rng() * 100;
    if (roll >= fc.hit) {
      log(st, att.name + ' missed ' + def.name + ' (' + fc.hit + '% to hit).');
      events.push({ type: 'miss', from: att.id, to: def.id, x: def.x, y: def.y });
      return;
    }
    var crit = st.rng() * 100 < fc.crit;
    var dmg = crit ? fc.dmg * 2 : fc.dmg;
    def.hp -= dmg;
    log(st, att.name + (crit ? ' CRITS ' : ' hits ') + def.name +
      ' for ' + dmg + '.');
    events.push({
      type: crit ? 'crit' : 'hit', from: att.id, to: def.id,
      x: def.x, y: def.y, dmg: dmg, counter: !!isCounter
    });
    // Mage/cultist splash: half damage to foes beside the target.
    if (att.skill === 'Splash' && dmg > 0) {
      aliveUnits(st, def.side).forEach(function (u) {
        if (u.id !== def.id && dist(u, def) === 1) {
          var sd = Math.max(1, Math.floor(dmg / 2));
          u.hp -= sd;
          events.push({ type: 'splash', from: att.id, to: u.id, x: u.x, y: u.y, dmg: sd });
          if (u.hp <= 0) kill(st, u, att, events);
        }
      });
    }
    if (def.hp <= 0) kill(st, def, att, events);
  }

  function kill(st, unit, killer, events) {
    if (!unit.alive) return;
    unit.alive = false; unit.hp = 0;
    log(st, unit.name + ' has fallen!');
    events.push({ type: 'death', unit: unit.id, x: unit.x, y: unit.y });
    if (unit.side === 'enemy') st.kills++; else st.losses++;
    if (killer) gainXp(st, killer, unit.boss ? 80 : 34, events);
  }

  // Resolve a full combat exchange. Returns animation events.
  function resolveCombat(st, att, def) {
    var events = [];
    var fc = forecast(st, att, def);
    strike(st, att, def, fc, events, false);
    if (def.alive && fc.counter) {
      var cfc = forecast(st, def, att);
      strike(st, def, att, cfc, events, true);
    }
    if (att.alive && def.alive && fc.doubles) {
      log(st, att.name + ' strikes again (speed advantage)!');
      strike(st, att, def, forecast(st, att, def), events, false);
    }
    if (att.alive && def.alive) gainXp(st, att, 12, events);
    att.acted = true;
    checkEnd(st);
    return events;
  }

  function resolveHeal(st, healer, target) {
    var amount = Math.min(12, target.maxHp - target.hp);
    target.hp += amount;
    log(st, healer.name + ' mends ' + target.name + ' for ' + amount + '.');
    healer.acted = true;
    gainXp(st, healer, 16, []);
    return [{ type: 'heal', from: healer.id, to: target.id, x: target.x, y: target.y, dmg: amount }];
  }

  function checkEnd(st) {
    if (st.over) return st.over;
    var players = aliveUnits(st, 'player');
    var enemies = aliveUnits(st, 'enemy');
    if (players.length === 0) st.over = 'defeat';
    else if (st.kind === 'boss' &&
      !enemies.some(function (u) { return u.boss; })) st.over = 'victory';
    else if (enemies.length === 0) st.over = 'victory';
    if (st.over) log(st, st.over === 'victory' ? 'Victory!' : 'The banner falls…');
    return st.over;
  }

  function seizeCheck(st, unit) {
    if (st.kind === 'seize' && unit.side === 'player' &&
        st.grid[unit.y][unit.x] === 'F' && !st.over) {
      st.over = 'victory';
      log(st, unit.name + ' seized the fort!');
      return true;
    }
    return false;
  }

  // Start-of-phase upkeep: terrain healing, reset acted flags.
  function beginPhase(st, side) {
    st.phase = side;
    aliveUnits(st, side).forEach(function (u) {
      u.acted = false; u.movedTiles = 0;
      var heal = terrainAt(st, u.x, u.y).heal;
      if (heal > 0 && u.hp < u.maxHp) {
        u.hp = Math.min(u.maxHp, u.hp + heal);
        log(st, u.name + ' recovers ' + heal + ' HP on the ' +
          terrainAt(st, u.x, u.y).name.toLowerCase() + '.');
      }
    });
    if (side === 'player') st.turn++;
  }

  // ---- Enemy AI -------------------------------------------------------
  // For each enemy: consider every reachable tile x every target in range,
  // score expected damage + kill bonus - expected counter damage + terrain
  // safety. Healers mend the most wounded ally; the boss holds his ground
  // until someone comes close. Returns a list of action descriptors the
  // caller animates one by one: {unit, path, targetId|null, healId|null}.
  function planEnemyPhase(st) {
    var actions = [];
    var foes = aliveUnits(st, 'enemy').sort(function (a, b) { return b.spd - a.spd; });
    // Simulate on a scratch copy so later enemies see earlier kills.
    foes.forEach(function (u) {
      if (!u.alive || st.over) return;
      var act = planUnit(st, u);
      actions.push(act);
      applyAction(st, act, true);
    });
    return actions;
  }

  function planUnit(st, u) {
    var reach = reachable(st, u);
    var targets = aliveUnits(st, u.side === 'enemy' ? 'player' : 'enemy');
    var best = null;
    reach.forEach(function (node, k) {
      var p = k.split(','), x = +p[0], y = +p[1];
      var terr = terrainAt(st, x, y);
      var safety = terr.def * 1.6 + terr.avo * 0.05;
      if (u.weapon === 'staff') {
        aliveUnits(st, u.side).forEach(function (ally) {
          if (ally.id === u.id || ally.hp >= ally.maxHp) return;
          var d = Math.abs(ally.x - x) + Math.abs(ally.y - y);
          if (d >= 1 && d <= 2) {
            var score = (ally.maxHp - ally.hp) * 2 + safety;
            if (!best || score > best.score) {
              best = { unit: u, toX: x, toY: y, healId: ally.id, score: score };
            }
          }
        });
        return;
      }
      targets.forEach(function (t) {
        var r = effRange(st, u, x, y);
        var d = Math.abs(t.x - x) + Math.abs(t.y - y);
        if (d < r[0] || d > r[1]) return;
        var fc = forecast(st, u, t, x, y);
        var expected = fc.dmg * fc.hit / 100 * (fc.doubles ? 1.7 : 1);
        var score = expected * 2 + safety;
        if (fc.lethal && fc.hit >= 60) score += 40;         // secure the kill
        if (t.hp <= fc.dmg) score += 18;
        if (t.cls === 'cleric' || t.cls === 'mage') score += 6; // hunt soft targets
        if (fc.counter) score -= fc.counter.dmg * fc.counter.hit / 100 * 1.1;
        if (u.boss) score += 4; // boss commits once in range
        if (!best || score > best.score) {
          best = { unit: u, toX: x, toY: y, targetId: t.id, score: score };
        }
      });
    });
    if (best) {
      best.path = pathTo(reach, best.toX, best.toY);
      return best;
    }
    // No attack available: advance toward the nearest foe (boss stays put
    // until a player is within 5 tiles, guarding the standard).
    var nearest = null, nd = 1e9;
    targets.forEach(function (t) {
      var d = dist(u, t);
      if (d < nd) { nd = d; nearest = t; }
    });
    if (!nearest || (u.boss && nd > 5) || (u.weapon === 'staff' && nd <= 3)) {
      return { unit: u, toX: u.x, toY: u.y, path: [{ x: u.x, y: u.y }], wait: true };
    }
    var bestTile = { x: u.x, y: u.y }, bestScore = -1e9;
    reach.forEach(function (node, k) {
      var p = k.split(','), x = +p[0], y = +p[1];
      var d = Math.abs(nearest.x - x) + Math.abs(nearest.y - y);
      var terr = terrainAt(st, x, y);
      var score = -d * 3 + terr.def * 1.4 + terr.avo * 0.04 - node.cost * 0.1;
      // Ranged units keep their distance instead of walking into melee.
      if (u.range[0] >= 2 && d < 2) score -= 12;
      if (score > bestScore) { bestScore = score; bestTile = { x: x, y: y }; }
    });
    return {
      unit: u, toX: bestTile.x, toY: bestTile.y,
      path: pathTo(reach, bestTile.x, bestTile.y), wait: false
    };
  }

  // Move + act. With simulate=true the combat resolves instantly (AI
  // planning / bot tests); the UI animates the same steps itself.
  function applyAction(st, act, simulate) {
    var u = act.unit;
    u.movedTiles = Math.abs(act.toX - u.x) + Math.abs(act.toY - u.y);
    u.x = act.toX; u.y = act.toY;
    var events = [];
    if (act.targetId) {
      var t = st.units.find(function (v) { return v.id === act.targetId; });
      if (t && t.alive) events = resolveCombat(st, u, t);
    } else if (act.healId) {
      var ally = st.units.find(function (v) { return v.id === act.healId; });
      if (ally && ally.alive) events = resolveHeal(st, u, ally);
    }
    u.acted = true;
    seizeCheck(st, u);
    checkEnd(st);
    return events;
  }

  // Scripted reinforcements arrive at the start of the named player turn.
  function spawnReinforcements(st) {
    var r = st.reinforcements;
    if (!r || st.turn !== r.turn || st.over) return [];
    st.reinforcements = null;
    var spawned = [];
    r.units.forEach(function (e, i) {
      if (unitAt(st, e[1], e[2])) return;
      var u = makeUnit(e[0], 'enemy', e[1], e[2], 1,
        DATA.CLASSES[e[0]].name + ' R' + (i + 1));
      if (st.hard) { u.atk += 2; u.maxHp += 4; u.hp += 4; }
      st.units.push(u);
      spawned.push(u);
    });
    if (spawned.length) log(st, r.note);
    return spawned;
  }

  // Greedy player bot for headless balance tests: same planner, player side.
  function planPlayerPhase(st) {
    var actions = [];
    aliveUnits(st, 'player').sort(function (a, b) { return b.spd - a.spd; })
      .forEach(function (u) {
        if (!u.alive || st.over) return;
        var act = planUnit(st, u);
        actions.push(act);
        applyAction(st, act, true);
      });
    return actions;
  }

  // Activation order for the HUD rail: fastest first, both sides mixed.
  function turnOrder(st) {
    return aliveUnits(st).sort(function (a, b) {
      if (a.side !== b.side) return a.side === st.phase ? -1 : 1;
      return b.spd - a.spd;
    });
  }

  var ENGINE = {
    newBattle: newBattle, reachable: reachable, pathTo: pathTo,
    attackTilesFrom: attackTilesFrom, dangerTiles: dangerTiles,
    forecast: forecast, resolveCombat: resolveCombat,
    resolveHeal: resolveHeal, beginPhase: beginPhase,
    planEnemyPhase: planEnemyPhase, planPlayerPhase: planPlayerPhase,
    planUnit: planUnit, applyAction: applyAction, turnOrder: turnOrder,
    unitAt: unitAt, terrainAt: terrainAt, aliveUnits: aliveUnits,
    spawnReinforcements: spawnReinforcements,
    checkEnd: checkEnd, seizeCheck: seizeCheck, effRange: effRange,
    dist: dist, log: log
  };
  root.EMBER_ENGINE = ENGINE;
  if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;
})(typeof window !== 'undefined' ? window : globalThis);
