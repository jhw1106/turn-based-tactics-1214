// EMBER BANNER — game controller: input, animation sequencing, screens.
// Engine (engine.js) owns the rules; renderer (render.js) owns the pixels.
(function () {
  'use strict';
  var DATA = window.EMBER_DATA, ENG = window.EMBER_ENGINE,
      R = window.EMBER_RENDER, AU = window.EMBER_AUDIO;
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(location.search);
  var SEED = parseInt(params.get('seed') || '20261214', 10);

  var G = {
    screen: 'title', st: null, t: 0, mouse: { x: -99, y: -99 },
    selected: null, hoverTile: null, hoverUnit: null, cursor: null,
    reach: null, attackSet: null, targetIds: null, pathPreview: null,
    forecast: null, dangerOn: false, dangerSet: null,
    movedThisTurn: false, preMove: null, animating: false,
    animPos: {}, floaters: [], particles: [], projectiles: [],
    banner: null, buttons: [], help: false, muted: false, hard: false,
    unlocked: 0, carried: null
  };
  try {
    G.unlocked = parseInt(localStorage.getItem('ember-unlocked') || '0', 10) || 0;
    var saved = localStorage.getItem('ember-carried');
    if (saved) G.carried = JSON.parse(saved);
  } catch (e) { /* private mode: play without persistence */ }

  function save() {
    try {
      localStorage.setItem('ember-unlocked', String(G.unlocked));
      if (G.carried) localStorage.setItem('ember-carried', JSON.stringify(G.carried));
    } catch (e) { /* ignore */ }
  }
  function banner(text, sub, color) {
    G.banner = { text: text, sub: sub, color: color, until: G.t + 1400 };
  }
  function floater(x, y, text, color, big) {
    var c = R.tileCenter(x, y);
    G.floaters.push({ x: c.x, y: c.y - 34, text: text, color: color, big: big, start: G.t });
  }
  function burst(x, y, color, n) {
    var c = R.tileCenter(x, y);
    for (var i = 0; i < (n || 14); i++) {
      var a = Math.random() * Math.PI * 2, sp = 0.4 + Math.random();
      G.particles.push({
        x: c.x, y: c.y - 8, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.7,
        r: 2 + Math.random() * 3, color: color, start: G.t, life: 550 + Math.random() * 350
      });
    }
  }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // ---- battle setup --------------------------------------------------
  function startChapter(idx, skipIntro) {
    G.st = ENG.newBattle(idx, SEED + idx * 101, idx > 0 ? G.carried : null,
      { hard: G.hard });
    G.st.turn = 1;
    G.screen = skipIntro ? 'battle' : 'intro';
    G.selected = null; G.reach = null; G.attackSet = null;
    G.targetIds = null; G.forecast = null; G.movedThisTurn = false;
    G.dangerOn = false; G.dangerSet = null;
    ENG.log(G.st, G.st.title);
    ENG.log(G.st, 'Objective: ' + G.st.objective);
    if (skipIntro) banner('PLAYER PHASE', G.st.objective, '#4da3ff');
  }

  function refreshDanger() {
    G.dangerSet = G.dangerOn ? ENG.dangerTiles(G.st, 'player') : null;
  }

  // Attack tiles for the selected unit: from its current tile once it has
  // moved; before moving, the union over every tile it can reach.
  function computeAttackSet() {
    var u = G.selected;
    if (!u) { G.attackSet = null; G.targetIds = null; return; }
    var set = new Set();
    var origins = [];
    if (G.movedThisTurn || !G.reach) origins = [{ x: u.x, y: u.y }];
    else G.reach.forEach(function (node, k) {
      var p = k.split(','); origins.push({ x: +p[0], y: +p[1] });
    });
    origins.forEach(function (o) {
      ENG.attackTilesFrom(G.st, u, o.x, o.y).forEach(function (t) {
        set.add(t.x + ',' + t.y);
      });
    });
    G.attackSet = set;
    G.targetIds = targetsFrom(u, u.x, u.y).map(function (t) { return t.id; });
  }
  function targetsFrom(u, x, y) {
    var r = ENG.effRange(G.st, u, x, y);
    var foeSide = u.side === 'player' ? 'enemy' : 'player';
    if (u.weapon === 'staff') {
      return ENG.aliveUnits(G.st, u.side).filter(function (a) {
        var d = Math.abs(a.x - x) + Math.abs(a.y - y);
        return a.id !== u.id && a.hp < a.maxHp && d >= 1 && d <= 2;
      });
    }
    return ENG.aliveUnits(G.st, foeSide).filter(function (t) {
      var d = Math.abs(t.x - x) + Math.abs(t.y - y);
      return d >= r[0] && d <= r[1];
    });
  }

  function select(u) {
    G.selected = u;
    G.movedThisTurn = false;
    G.preMove = null;
    G.reach = ENG.reachable(G.st, u);
    computeAttackSet();
    G.forecast = null;
    AU.play('select');
  }
  function deselect() {
    G.selected = null; G.reach = null; G.attackSet = null;
    G.targetIds = null; G.pathPreview = null; G.forecast = null;
    G.movedThisTurn = false; G.preMove = null;
  }

  // ---- animation helpers ---------------------------------------------
  function animatePath(u, path) {
    return new Promise(function (resolve) {
      if (!path || path.length < 2) { resolve(); return; }
      var seg = 0, start = performance.now(), SEG_MS = 130;
      function frame(now) {
        var k = (now - start) / SEG_MS;
        if (k >= 1) {
          seg++; start = now; k = 0;
          AU.play('move');
          if (seg >= path.length - 1) {
            delete G.animPos[u.id];
            resolve();
            return;
          }
        }
        var a = R.tileCenter(path[seg].x, path[seg].y);
        var b = R.tileCenter(path[seg + 1].x, path[seg + 1].y);
        G.animPos[u.id] = {
          x: a.x + (b.x - a.x) * k,
          y: a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 5
        };
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }
  function animateLunge(u, target) {
    return new Promise(function (resolve) {
      var from = R.tileCenter(u.x, u.y), to = R.tileCenter(target.x, target.y);
      var dx = (to.x - from.x) * 0.32, dy = (to.y - from.y) * 0.32;
      var start = performance.now();
      function frame(now) {
        var k = (now - start) / 260;
        if (k >= 1) { delete G.animPos[u.id]; resolve(); return; }
        var s = Math.sin(k * Math.PI);
        G.animPos[u.id] = { x: from.x + dx * s, y: from.y + dy * s };
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
  }
  function fireProjectile(att, def) {
    var a = R.tileCenter(att.x, att.y), b = R.tileCenter(def.x, def.y);
    var kind = att.weapon === 'bow' ? 'arrow'
      : att.weapon === 'staff' ? 'heal' : 'magic';
    G.projectiles.push({
      x1: a.x + 14, y1: a.y - 18, x2: b.x, y2: b.y - 10,
      start: G.t, dur: 300, kind: kind, arc: kind === 'arrow' ? 34 : 12
    });
    AU.play(kind === 'arrow' ? 'bow' : 'magic');
    return sleep(320);
  }
  function showEvents(events) {
    events.forEach(function (ev) {
      if (ev.type === 'hit' || ev.type === 'splash') {
        floater(ev.x, ev.y, '-' + ev.dmg, ev.counter ? '#ffb09a' : '#ffd76a');
        burst(ev.x, ev.y, '#ffb04e', 10);
        AU.play('hit');
      } else if (ev.type === 'crit') {
        floater(ev.x, ev.y, 'CRIT -' + ev.dmg, '#ff6a55', true);
        burst(ev.x, ev.y, '#ff6a55', 22);
        AU.play('crit');
      } else if (ev.type === 'miss') {
        floater(ev.x, ev.y, 'MISS', '#cfd6e4');
        AU.play('miss');
      } else if (ev.type === 'heal') {
        floater(ev.x, ev.y, '+' + ev.dmg, '#9fe8b0', true);
        burst(ev.x, ev.y, '#9fe8b0', 16);
        AU.play('heal');
      } else if (ev.type === 'death') {
        floater(ev.x, ev.y, 'FALLEN', '#ff8a7a', true);
        burst(ev.x, ev.y, '#c03a30', 26);
        AU.play('death');
      } else if (ev.type === 'levelup') {
        floater(ev.x, ev.y, 'LEVEL UP!', '#ffe28a', true);
        burst(ev.x, ev.y, '#ffe28a', 24);
        AU.play('levelup');
      }
    });
  }

  // One full attack/heal with animation. Rules resolve in the engine.
  async function performAction(att, target) {
    G.animating = true;
    if (att.weapon === 'staff') {
      await fireProjectile(att, target);
      showEvents(ENG.resolveHeal(G.st, att, target));
    } else {
      if (att.range[1] > 1 || ENG.dist(att, target) > 1) {
        await fireProjectile(att, target);
      } else {
        AU.play('swing');
        await animateLunge(att, target);
      }
      var before = target.hp;
      var events = ENG.resolveCombat(G.st, att, target);
      showEvents(events);
      if (target.alive && before > target.hp) burst(target.x, target.y, '#ffd76a', 6);
    }
    await sleep(420);
    G.animating = false;
    refreshDanger();
    checkBattleEnd();
  }

  function checkBattleEnd() {
    if (!G.st || !G.st.over || G.screen === 'end') return false;
    var win = G.st.over === 'victory';
    if (win) {
      G.unlocked = Math.max(G.unlocked, Math.min(2, G.st.chapter + 1));
      G.carried = {};
      G.st.units.filter(function (u) { return u.side === 'player'; })
        .forEach(function (u) {
          G.carried[u.cls] = { level: u.level, xp: u.xp, hp: u.alive ? u.hp : 8 };
        });
      save();
      AU.play('victory');
    } else AU.play('defeat');
    setTimeout(function () { G.screen = 'end'; }, 900);
    return true;
  }

  // ---- phases ---------------------------------------------------------
  async function endPlayerTurn() {
    if (G.animating || !G.st || G.st.over) return;
    deselect();
    G.animating = true;
    ENG.beginPhase(G.st, 'enemy');
    banner('ENEMY PHASE', 'The raiders move…', '#ff5a4e');
    AU.play('enemyHorn');
    await sleep(1050);
    var foes = ENG.aliveUnits(G.st, 'enemy')
      .sort(function (a, b) { return b.spd - a.spd; });
    for (var i = 0; i < foes.length; i++) {
      var u = foes[i];
      if (!u.alive || G.st.over) break;
      var act = ENG.planUnit(G.st, u);
      if (act.path && act.path.length > 1) {
        await animatePath(u, act.path);
        u.movedTiles = Math.abs(act.toX - u.x) + Math.abs(act.toY - u.y);
        u.x = act.toX; u.y = act.toY;
      }
      if (act.targetId) {
        var t = G.st.units.find(function (v) { return v.id === act.targetId; });
        if (t && t.alive) await performAction(u, t);
      } else if (act.healId) {
        var ally = G.st.units.find(function (v) { return v.id === act.healId; });
        if (ally && ally.alive) await performAction(u, ally);
      }
      u.acted = true;
      ENG.seizeCheck(G.st, u);
      if (checkBattleEnd()) { G.animating = false; return; }
      await sleep(120);
    }
    G.animating = false;
    if (G.st.over) { checkBattleEnd(); return; }
    ENG.beginPhase(G.st, 'player');
    var arrived = ENG.spawnReinforcements(G.st);
    if (arrived.length) {
      banner('REINFORCEMENTS', 'Enemy reinforcements have arrived!', '#ff5a4e');
      AU.play('enemyHorn');
      arrived.forEach(function (u) { burst(u.x, u.y, '#ff5a4e', 18); });
      await sleep(1100);
    }
    banner('PLAYER PHASE', 'Turn ' + G.st.turn + ' — ' + G.st.objective, '#4da3ff');
    AU.play('horn');
    refreshDanger();
    var first = ENG.aliveUnits(G.st, 'player')[0];
    if (first) select(first);
  }

  function finishUnit(u) {
    u.acted = true;
    ENG.seizeCheck(G.st, u);
    deselect();
    refreshDanger();
    if (checkBattleEnd()) return;
    var next = ENG.aliveUnits(G.st, 'player')
      .filter(function (v) { return !v.acted; })[0];
    if (next) select(next);
  }

  // ---- input ----------------------------------------------------------
  async function clickTile(tile) {
    var st = G.st;
    if (!st || G.animating || G.screen !== 'battle' || st.over) return;
    if (st.phase !== 'player') return;
    var clicked = ENG.unitAt(st, tile.x, tile.y);
    var sel = G.selected;
    // Attack / heal a highlighted target.
    if (sel && clicked && G.targetIds && G.targetIds.indexOf(clicked.id) >= 0) {
      var att = sel;
      deselect();
      await performAction(att, clicked);
      if (!st.over) {
        var next = ENG.aliveUnits(st, 'player')
          .filter(function (v) { return !v.acted; })[0];
        if (next) select(next);
      }
      return;
    }
    // Select one of your ready units.
    if (clicked && clicked.side === 'player' && !clicked.acted) {
      if (sel && G.movedThisTurn && clicked.id !== sel.id) {
        // switching away after moving finishes the moved unit
        finishUnit(sel);
      }
      select(clicked);
      return;
    }
    // Move the selected unit.
    if (sel && !G.movedThisTurn && G.reach &&
        G.reach.has(tile.x + ',' + tile.y) && !clicked) {
      var path = ENG.pathTo(G.reach, tile.x, tile.y);
      G.preMove = { x: sel.x, y: sel.y };
      G.animating = true;
      await animatePath(sel, path);
      sel.movedTiles = Math.abs(tile.x - sel.x) + Math.abs(tile.y - sel.y);
      sel.x = tile.x; sel.y = tile.y;
      G.movedThisTurn = true;
      G.animating = false;
      G.reach = null;
      computeAttackSet();
      AU.play('confirm');
      if (ENG.seizeCheck(st, sel)) { checkBattleEnd(); return; }
      if (!G.targetIds.length) finishUnit(sel); // nothing to hit: done
      return;
    }
    if (clicked && clicked.side === 'enemy') {
      G.hoverUnit = clicked;
      AU.play('select');
    }
  }

  function updateHover(tile) {
    G.hoverTile = tile;
    G.hoverUnit = tile && G.st ? ENG.unitAt(G.st, tile.x, tile.y) : null;
    G.pathPreview = null;
    G.forecast = null;
    var sel = G.selected;
    if (!sel || !tile || G.screen !== 'battle') return;
    if (!G.movedThisTurn && G.reach && G.reach.has(tile.x + ',' + tile.y) &&
        !G.hoverUnit) {
      G.pathPreview = ENG.pathTo(G.reach, tile.x, tile.y);
    }
    // Forecast: hovering a target the selected unit can hit from here,
    // or from the hovered move tile.
    var target = G.hoverUnit;
    if (target && sel.weapon === 'staff' && target.side === 'player' &&
        G.targetIds && G.targetIds.indexOf(target.id) >= 0) {
      G.healPreview = { healer: sel, target: target,
        amount: Math.min(12, target.maxHp - target.hp) };
    } else G.healPreview = null;
    if (target && target.side === 'enemy' && sel.weapon !== 'staff') {
      var fromHere = targetsFrom(sel, sel.x, sel.y)
        .some(function (t) { return t.id === target.id; });
      if (fromHere) {
        G.forecast = { att: sel, def: target, fc: ENG.forecast(G.st, sel, target) };
      }
    }
  }

  function canvasPos(ev) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * (canvas.width / rect.width),
      y: (ev.clientY - rect.top) * (canvas.height / rect.height)
    };
  }
  canvas.addEventListener('mousemove', function (ev) {
    G.mouse = canvasPos(ev);
    updateHover(R.tileAt(G.mouse.x, G.mouse.y));
  });
  canvas.addEventListener('click', function (ev) {
    AU.unlock();
    var pos = canvasPos(ev);
    G.mouse = pos;
    for (var i = 0; i < G.buttons.length; i++) {
      var b = G.buttons[i];
      if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
        handleButton(b.id);
        return;
      }
    }
    var tile = R.tileAt(pos.x, pos.y);
    if (tile) clickTile(tile);
  });
  canvas.addEventListener('contextmenu', function (ev) {
    ev.preventDefault();
    undoOrCancel();
  });
  function undoOrCancel() {
    if (G.animating) return;
    if (G.selected && G.movedThisTurn && G.preMove) {
      G.selected.x = G.preMove.x;
      G.selected.y = G.preMove.y;
      G.selected.movedTiles = 0;
      var u = G.selected;
      select(u);
      AU.play('cancel');
    } else if (G.selected) {
      deselect();
      AU.play('cancel');
    }
  }

  function handleButton(id) {
    AU.unlock();
    if (id.indexOf('chapter') === 0) {
      startChapter(parseInt(id.slice(7), 10), false);
    } else if (id === 'begin') {
      G.screen = 'battle';
      banner('PLAYER PHASE', G.st.objective, '#4da3ff');
      AU.play('horn');
      var first = ENG.aliveUnits(G.st, 'player')[0];
      if (first) select(first);
    } else if (id === 'endturn') {
      endPlayerTurn();
    } else if (id === 'danger') {
      G.dangerOn = !G.dangerOn;
      refreshDanger();
      AU.play('select');
    } else if (id === 'wait') {
      if (G.selected) finishUnit(G.selected);
    } else if (id === 'undo') {
      undoOrCancel();
    } else if (id === 'help' || id === 'closehelp') {
      G.help = !G.help;
    } else if (id === 'restart') {
      startChapter(G.st.chapter, true);
    } else if (id === 'mute') {
      G.muted = AU.toggleMute();
    } else if (id === 'difficulty') {
      G.hard = !G.hard;
      AU.play('confirm');
    } else if (id === 'next') {
      startChapter(G.st.chapter + 1, false);
    } else if (id === 'retry') {
      startChapter(G.st.chapter, false);
    } else if (id === 'title') {
      G.screen = 'title';
      G.st = null;
      deselect();
    }
  }

  window.addEventListener('keydown', function (ev) {
    var key = ev.key.toLowerCase();
    if (key === 'h') { G.help = !G.help; return; }
    if (key === 'm') { G.muted = AU.toggleMute(); return; }
    if (G.screen !== 'battle' || !G.st) return;
    if (key === 'escape') { undoOrCancel(); return; }
    if (key === 'e') { endPlayerTurn(); return; }
    if (key === 'd') { G.dangerOn = !G.dangerOn; refreshDanger(); return; }
    if (key === 'tab') {
      ev.preventDefault();
      var ready = ENG.aliveUnits(G.st, 'player')
        .filter(function (u) { return !u.acted; });
      if (!ready.length) return;
      var idx = G.selected ? ready.findIndex(function (u) {
        return u.id === G.selected.id;
      }) : -1;
      if (G.selected && G.movedThisTurn) finishUnit(G.selected);
      else select(ready[(idx + 1) % ready.length]);
      return;
    }
    var dirs = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0],
                 arrowright: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d2: [1, 0] };
    if (dirs[key]) {
      ev.preventDefault();
      if (!G.cursor) G.cursor = G.selected
        ? { x: G.selected.x, y: G.selected.y } : { x: 0, y: 0 };
      G.cursor.x = Math.max(0, Math.min(DATA.W - 1, G.cursor.x + dirs[key][0]));
      G.cursor.y = Math.max(0, Math.min(DATA.H - 1, G.cursor.y + dirs[key][1]));
      updateHover(G.cursor);
      return;
    }
    if (key === 'enter' || key === ' ') {
      ev.preventDefault();
      if (G.cursor) clickTile(G.cursor);
    }
  });

  // ---- staged screenshots (?shot=...) ---------------------------------
  // Real game states arranged for the cover shots: units advanced, damage
  // taken, a forecast open — exactly what a player sees mid-battle.
  function stageShot(name) {
    if (name === 'title') { G.screen = 'title'; G.unlocked = 2; return; }
    if (name === 'boss') {
      G.carried = {};
      ['knight', 'lancer', 'archer', 'mage', 'cleric', 'rogue'].forEach(function (c) {
        G.carried[c] = { level: 4, xp: 40, hp: 99 };
      });
      startChapter(2, true);
      var st = G.st;
      st.turn = 5;
      var place = { knight: [5, 4], lancer: [5, 3], archer: [4, 5],
                    mage: [6, 5], cleric: [4, 3], rogue: [6, 3] };
      st.units.forEach(function (u) {
        if (u.side === 'player') { u.x = place[u.cls][0]; u.y = place[u.cls][1]; }
      });
      var brute = st.units.find(function (u) { return u.cls === 'brute'; });
      brute.hp = 14;
      var boss = st.units.find(function (u) { return u.boss; });
      boss.hp = 31;
      ENG.log(st, 'Sable scorches Brute 1 and the Warlord!');
      ENG.log(st, 'Warlord Vesskar: "The standard does not fall."');
      G.dangerOn = true; refreshDanger();
      var mage = st.units.find(function (u) { return u.cls === 'mage'; });
      select(mage);
      G.movedThisTurn = true; G.reach = null; computeAttackSet();
      G.hoverUnit = brute;
      G.forecast = { att: mage, def: brute, fc: ENG.forecast(st, mage, brute) };
      G.banner = null;
      return;
    }
    if (name === 'victory') {
      startChapter(0, true);
      var st2 = G.st;
      st2.turn = 6; st2.kills = 7; st2.losses = 0; st2.over = 'victory';
      st2.units.forEach(function (u) {
        if (u.side === 'enemy') u.alive = false;
        if (u.side === 'player') { u.level = 2; u.x += 4; }
      });
      G.screen = 'end';
      G.banner = null;
      return;
    }
    // default: cover battle, chapter I mid-fight at the bridge
    startChapter(0, true);
    var s = G.st;
    s.turn = 3;
    var spots = { knight: [5, 4], lancer: [6, 3], archer: [4, 5],
                  mage: [4, 3], cleric: [3, 4], rogue: [6, 5] };
    s.units.forEach(function (u) {
      if (u.side === 'player') { u.x = spots[u.cls][0]; u.y = spots[u.cls][1]; }
    });
    var eLancer = s.units.filter(function (u) { return u.cls === 'lancer' && u.side === 'enemy'; })[1];
    eLancer.x = 7; eLancer.y = 4; eLancer.hp = 13;
    var eBrute = s.units.find(function (u) { return u.cls === 'brute'; });
    eBrute.hp = 21;
    var knight = s.units.find(function (u) { return u.cls === 'knight' && u.side === 'player'; });
    knight.hp = 24; knight.acted = true;
    ENG.log(s, 'Fenwick hits Lancer 2 for 9.');
    ENG.log(s, 'Ser Brann holds the bridge (Bulwark).');
    ENG.log(s, 'Brute 1 missed Ser Brann (62% to hit).');
    G.dangerOn = false;
    var archer = s.units.find(function (u) { return u.cls === 'archer' && u.side === 'player'; });
    select(archer);
    G.hoverUnit = eLancer;
    G.hoverTile = { x: eLancer.x, y: eLancer.y };
    G.forecast = { att: archer, def: eLancer, fc: ENG.forecast(s, archer, eLancer) };
    G.banner = null;
  }

  // ---- boot + loop -----------------------------------------------------
  var shot = params.get('shot');
  if (shot) stageShot(shot);
  function frame(now) {
    G.t = now;
    G.floaters = G.floaters.filter(function (f) { return now - f.start < 1200; });
    G.particles = G.particles.filter(function (p) { return now - p.start < p.life; });
    G.projectiles = G.projectiles.filter(function (p) { return now - p.start < p.dur + 40; });
    R.draw(ctx, G);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Test hooks for headless play-testing (not used by the game itself).
  window.EMBER = {
    G: G,
    get screen() { return G.screen; },
    state: function () {
      if (!G.st) return { screen: G.screen };
      return {
        screen: G.screen, turn: G.st.turn, phase: G.st.phase,
        over: G.st.over, chapter: G.st.chapter,
        players: ENG.aliveUnits(G.st, 'player').length,
        enemies: ENG.aliveUnits(G.st, 'enemy').length,
        selected: G.selected ? G.selected.name : null,
        animating: G.animating
      };
    },
    buttons: function () { return G.buttons.slice(); },
    clickButton: function (id) { handleButton(id); },
    clickTile: function (x, y) { return clickTile({ x: x, y: y }); },
    tileCenter: function (x, y) { return R.tileCenter(x, y); }
  };
})();
