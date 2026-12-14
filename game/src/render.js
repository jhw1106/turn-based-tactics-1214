// EMBER BANNER — canvas renderer: battlefield, unit tokens, HUD panels.
// All art is drawn with paths at runtime; there are no image assets.
(function (root) {
  'use strict';
  var DATA = root.EMBER_DATA, ENG = root.EMBER_ENGINE;
  var TILE = 64, BX = 32, BY = 108;           // board origin + tile size
  var PANEL_X = 824, PANEL_W = 424;
  var GOLD = '#e8b64c', INK = '#f3ead8', DIM = '#b8ab90';
  var PLAYER_C = '#4da3ff', ENEMY_C = '#ff5a4e';

  function tileCenter(x, y) {
    return { x: BX + x * TILE + TILE / 2, y: BY + y * TILE + TILE / 2 };
  }
  function tileAt(px, py) {
    var x = Math.floor((px - BX) / TILE), y = Math.floor((py - BY) / TILE);
    if (x < 0 || y < 0 || x >= DATA.W || y >= DATA.H) return null;
    return { x: x, y: y };
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function panel(ctx, x, y, w, h, fill) {
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = fill || 'rgba(24,28,42,0.92)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,182,76,0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  function text(ctx, s, x, y, size, color, align, bold, font) {
    ctx.font = (bold ? '700 ' : '') + size + 'px ' + (font || '"Segoe UI",system-ui,sans-serif');
    ctx.fillStyle = color || INK;
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(s, x, y);
  }
  function wrap(ctx, s, x, y, maxW, size, color, lineH) {
    ctx.font = size + 'px "Segoe UI",system-ui,sans-serif';
    var words = s.split(' '), line = '', yy = y;
    words.forEach(function (w) {
      var trial = line ? line + ' ' + w : w;
      if (ctx.measureText(trial).width > maxW && line) {
        text(ctx, line, x, yy, size, color);
        line = w; yy += lineH || size + 5;
      } else line = trial;
    });
    if (line) text(ctx, line, x, yy, size, color);
    return yy + (lineH || size + 5);
  }

  // ---- terrain -------------------------------------------------------
  function hash(x, y) {
    var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function drawTerrain(ctx, st, t) {
    for (var y = 0; y < DATA.H; y++) for (var x = 0; x < DATA.W; x++) {
      var ch = st.grid[y][x], px = BX + x * TILE, py = BY + y * TILE;
      var even = (x + y) % 2 === 0;
      // base ground
      ctx.fillStyle = ch === '~' || ch === 's' ? '#1d4e6b'
        : even ? '#3d5c3a' : '#365434';
      if (ch === 'h') ctx.fillStyle = even ? '#6b6242' : '#615839';
      if (ch === '#') ctx.fillStyle = '#4a4a52';
      ctx.fillRect(px, py, TILE, TILE);
      // speckle detail, deterministic per tile
      ctx.fillStyle = 'rgba(255,255,220,0.05)';
      for (var i = 0; i < 3; i++) {
        ctx.fillRect(px + 6 + hash(x * 3 + i, y) * 50,
                     py + 6 + hash(x, y * 3 + i) * 50, 3, 2);
      }
      if (ch === 'f') drawForest(ctx, px, py, x, y);
      else if (ch === 'h') drawHill(ctx, px, py);
      else if (ch === '~') drawWater(ctx, px, py, t, x, y, false);
      else if (ch === 's') drawWater(ctx, px, py, t, x, y, true);
      else if (ch === '=') drawBridge(ctx, px, py);
      else if (ch === '#') drawRuin(ctx, px, py, x, y);
      else if (ch === 'F') drawFort(ctx, px, py);
      else if (ch === 'v') drawVillage(ctx, px, py);
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
    // board frame
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3;
    ctx.strokeRect(BX - 2, BY - 2, DATA.W * TILE + 4, DATA.H * TILE + 4);
  }
  function pine(ctx, cx, cy, s, shade) {
    ctx.fillStyle = shade;
    for (var i = 0; i < 3; i++) {
      var w = s * (1 - i * 0.24), yy = cy - i * s * 0.42;
      ctx.beginPath();
      ctx.moveTo(cx - w / 2, yy);
      ctx.lineTo(cx + w / 2, yy);
      ctx.lineTo(cx, yy - s * 0.62);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#4a3520';
    ctx.fillRect(cx - 2, cy, 4, 6);
  }
  function drawForest(ctx, px, py, x, y) {
    pine(ctx, px + 18 + hash(x, y) * 8, py + 44, 30, '#1e4028');
    pine(ctx, px + 44, py + 38 + hash(y, x) * 8, 36, '#265233');
    pine(ctx, px + 32, py + 54, 26, '#2d5f3a');
  }
  function drawHill(ctx, px, py) {
    ctx.fillStyle = '#857a52';
    ctx.beginPath();
    ctx.ellipse(px + 32, py + 46, 27, 15, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#978a5e';
    ctx.beginPath();
    ctx.ellipse(px + 32, py + 42, 19, 11, 0, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,50,25,0.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 22, py + 40); ctx.lineTo(px + 32, py + 30);
    ctx.lineTo(px + 42, py + 40); ctx.stroke();
  }
  function drawWater(ctx, px, py, t, x, y, shallow) {
    ctx.fillStyle = shallow ? '#2a6b8a' : '#1d4e6b';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.strokeStyle = 'rgba(180,230,255,0.5)'; ctx.lineWidth = 2;
    for (var i = 0; i < 2; i++) {
      var yy = py + 18 + i * 24 + Math.sin(t / 600 + x + y + i * 2) * 2;
      ctx.beginPath();
      ctx.moveTo(px + 8, yy);
      ctx.quadraticCurveTo(px + 22, yy - 5, px + 36, yy);
      ctx.quadraticCurveTo(px + 48, yy + 5, px + 57, yy);
      ctx.stroke();
    }
    if (shallow) {
      ctx.fillStyle = 'rgba(220,200,160,0.7)';
      ctx.beginPath(); ctx.ellipse(px + 20, py + 30, 9, 5, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(px + 44, py + 44, 11, 6, 0, 0, 7); ctx.fill();
    }
  }
  function drawBridge(ctx, px, py) {
    ctx.fillStyle = '#1d4e6b'; ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(px, py + 8, TILE, 48);
    ctx.fillStyle = '#75582f';
    for (var i = 0; i < 5; i++) ctx.fillRect(px + 4 + i * 13, py + 8, 3, 48);
    ctx.fillStyle = '#5d4525';
    ctx.fillRect(px, py + 8, TILE, 5); ctx.fillRect(px, py + 51, TILE, 5);
  }
  function drawRuin(ctx, px, py, x, y) {
    ctx.fillStyle = '#6a6a74';
    ctx.fillRect(px + 8, py + 26, 20, 30);
    ctx.fillRect(px + 34, py + 16, 16, 40);
    ctx.fillStyle = '#7d7d88';
    ctx.fillRect(px + 8, py + 26, 20, 6);
    ctx.fillRect(px + 34, py + 16, 16, 6);
    ctx.fillStyle = '#55555f';
    ctx.fillRect(px + 14 + hash(x, y) * 20, py + 50, 14, 8);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px + 40, py + 22); ctx.lineTo(px + 36, py + 40);
    ctx.lineTo(px + 43, py + 52); ctx.stroke();
  }
  function drawFort(ctx, px, py) {
    ctx.fillStyle = '#8b8b96';
    ctx.fillRect(px + 10, py + 18, 44, 38);
    ctx.fillStyle = '#a3a3ae';
    for (var i = 0; i < 4; i++) ctx.fillRect(px + 10 + i * 12, py + 10, 8, 10);
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath();
    ctx.moveTo(px + 25, py + 56); ctx.lineTo(px + 25, py + 38);
    ctx.quadraticCurveTo(px + 32, py + 30, px + 39, py + 38);
    ctx.lineTo(px + 39, py + 56); ctx.closePath(); ctx.fill();
    // banner pole + pennant: the seize objective must read at a glance
    ctx.strokeStyle = '#ddd'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px + 32, py + 12); ctx.lineTo(px + 32, py - 2); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(px + 32, py - 2); ctx.lineTo(px + 48, py + 3);
    ctx.lineTo(px + 32, py + 8); ctx.closePath(); ctx.fill();
  }
  function drawVillage(ctx, px, py) {
    ctx.fillStyle = '#c9b18a';
    ctx.fillRect(px + 12, py + 32, 26, 20);
    ctx.fillStyle = '#9a4a34';
    ctx.beginPath();
    ctx.moveTo(px + 8, py + 33); ctx.lineTo(px + 25, py + 18);
    ctx.lineTo(px + 42, py + 33); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d4525'; ctx.fillRect(px + 21, py + 40, 8, 12);
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(px + 15, py + 38, 5, 5);
    ctx.fillStyle = '#b39a72'; ctx.fillRect(px + 42, py + 40, 14, 12);
    ctx.fillStyle = '#7d3c2a';
    ctx.beginPath();
    ctx.moveTo(px + 40, py + 41); ctx.lineTo(px + 49, py + 32);
    ctx.lineTo(px + 58, py + 41); ctx.closePath(); ctx.fill();
  }

  // ---- unit tokens ---------------------------------------------------
  var CLASS_COLORS = {
    knight: '#c8ccd6', lancer: '#7fb069', archer: '#a9713f',
    mage: '#e07a2f', cleric: '#f2e6c9', rogue: '#5b4a8a',
    brute: '#8a3b2e', cultist: '#4a2e5c', warlord: '#2b2b33'
  };
  function drawUnit(ctx, u, cx, cy, t, opts) {
    opts = opts || {};
    var s = u.boss ? 1.22 : 1;
    var bob = opts.moving ? Math.abs(Math.sin(t / 90)) * 3
      : Math.sin(t / 700 + u.id * 1.7) * 1.2;
    var baseY = cy + 20 * s;
    // ground shadow + side ring
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(cx, baseY + 3, 17 * s, 6 * s, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = u.side === 'player' ? PLAYER_C : ENEMY_C;
    ctx.lineWidth = opts.selected ? 3.5 : 2.5;
    ctx.beginPath(); ctx.ellipse(cx, baseY + 3, 19 * s, 7.5 * s, 0, 0, 7); ctx.stroke();
    if (opts.selected) {
      ctx.strokeStyle = 'rgba(255,220,120,' + (0.55 + 0.4 * Math.sin(t / 160)) + ')';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, baseY + 3, 24 * s, 10 * s, 0, 0, 7); ctx.stroke();
    }
    var body = CLASS_COLORS[u.cls];
    var topY = cy - 16 * s - bob;
    // cloak / body
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(cx - 13 * s, baseY);
    ctx.quadraticCurveTo(cx - 12 * s, topY + 8 * s, cx - 6 * s, topY);
    ctx.lineTo(cx + 6 * s, topY);
    ctx.quadraticCurveTo(cx + 12 * s, topY + 8 * s, cx + 13 * s, baseY);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.moveTo(cx, topY); ctx.lineTo(cx + 6 * s, topY);
    ctx.quadraticCurveTo(cx + 12 * s, topY + 8 * s, cx + 13 * s, baseY);
    ctx.lineTo(cx, baseY); ctx.closePath(); ctx.fill();
    // sash in side colour
    ctx.fillStyle = u.side === 'player' ? '#2f6fd0' : '#c03a30';
    ctx.fillRect(cx - 9 * s, cy + 6 * s - bob, 18 * s, 4.5 * s);
    // head
    var hy = topY - 7 * s;
    ctx.fillStyle = u.cls === 'cultist' ? '#e8e0d0' : '#f0c8a0';
    ctx.beginPath(); ctx.arc(cx, hy, 8 * s, 0, 7); ctx.fill();
    drawHeadgear(ctx, u, cx, hy, s);
    drawWeapon(ctx, u, cx, cy - bob, s, t);
    if (u.acted && !opts.noDim) {
      ctx.fillStyle = 'rgba(20,22,34,0.45)';
      ctx.beginPath(); ctx.arc(cx, cy - 2 * s - bob, 21 * s, 0, 7); ctx.fill();
    }
    // HP bar + number
    var bw = 40 * s, bx = cx - bw / 2, by = baseY + 9;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 8);
    var frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#58c94e' : frac > 0.25 ? '#e8b64c' : '#e84c3d';
    ctx.fillRect(bx, by, bw * frac, 6);
    text(ctx, String(u.hp), cx, by + 3.5, 10, '#fff', 'center', true);
    if (u.boss) text(ctx, 'BOSS', cx, hy - 20 * s, 11, GOLD, 'center', true);
  }
  function drawHeadgear(ctx, u, cx, hy, s) {
    ctx.fillStyle = '#3a3a44';
    if (u.cls === 'knight') {
      ctx.fillStyle = '#d7dbe4';
      ctx.beginPath(); ctx.arc(cx, hy - 1 * s, 8.5 * s, Math.PI, 0); ctx.fill();
      ctx.fillRect(cx - 8.5 * s, hy - 2 * s, 17 * s, 3 * s);
      ctx.fillStyle = '#2f6fd0';
      ctx.beginPath();
      ctx.moveTo(cx, hy - 9 * s);
      ctx.quadraticCurveTo(cx + 9 * s, hy - 14 * s, cx + 12 * s, hy - 5 * s);
      ctx.quadraticCurveTo(cx + 5 * s, hy - 8 * s, cx, hy - 6 * s);
      ctx.fill();
    } else if (u.cls === 'mage' || u.cls === 'cultist') {
      ctx.fillStyle = u.cls === 'mage' ? '#b85a1e' : '#33204a';
      ctx.beginPath();
      ctx.moveTo(cx - 11 * s, hy - 3 * s);
      ctx.lineTo(cx + 11 * s, hy - 3 * s);
      ctx.lineTo(cx + 3 * s, hy - 22 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.arc(cx + 3 * s, hy - 22 * s, 2.6 * s, 0, 7); ctx.fill();
    } else if (u.cls === 'cleric' || u.cls === 'rogue' || u.cls === 'archer') {
      ctx.fillStyle = u.cls === 'cleric' ? '#e8dcc0'
        : u.cls === 'rogue' ? '#463a6e' : '#5d6e3a';
      ctx.beginPath(); ctx.arc(cx, hy - 1 * s, 9 * s, Math.PI * 0.95, Math.PI * 2.05);
      ctx.lineTo(cx + 9 * s, hy + 5 * s); ctx.lineTo(cx - 9 * s, hy + 5 * s);
      ctx.closePath(); ctx.fill();
      if (u.cls === 'cleric') {
        ctx.fillStyle = GOLD;
        ctx.fillRect(cx - 1.5 * s, hy - 12 * s, 3 * s, 8 * s);
        ctx.fillRect(cx - 4 * s, hy - 10 * s, 8 * s, 3 * s);
      }
    } else if (u.cls === 'warlord') {
      ctx.fillStyle = '#1c1c22';
      ctx.beginPath(); ctx.arc(cx, hy - 1 * s, 9 * s, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#d8cfb8'; ctx.lineWidth = 3.5 * s;
      ctx.beginPath();
      ctx.moveTo(cx - 8 * s, hy - 5 * s);
      ctx.quadraticCurveTo(cx - 16 * s, hy - 14 * s, cx - 13 * s, hy - 20 * s);
      ctx.moveTo(cx + 8 * s, hy - 5 * s);
      ctx.quadraticCurveTo(cx + 16 * s, hy - 14 * s, cx + 13 * s, hy - 20 * s);
      ctx.stroke();
      ctx.fillStyle = '#ff5a4e';
      ctx.fillRect(cx - 5 * s, hy - 1 * s, 3 * s, 2.4 * s);
      ctx.fillRect(cx + 2 * s, hy - 1 * s, 3 * s, 2.4 * s);
    } else { // lancer / brute: circlet or bare with headband
      ctx.fillStyle = u.cls === 'brute' ? '#c03a30' : GOLD;
      ctx.fillRect(cx - 8 * s, hy - 6 * s, 16 * s, 3.5 * s);
    }
    // eyes
    if (u.cls !== 'warlord' && u.cls !== 'cultist') {
      ctx.fillStyle = '#26221c';
      ctx.fillRect(cx - 4 * s, hy, 2.2 * s, 2.6 * s);
      ctx.fillRect(cx + 2 * s, hy, 2.2 * s, 2.6 * s);
    }
  }
  function drawWeapon(ctx, u, cx, cy, s, t) {
    var hx = cx + 13 * s, hy = cy + 2 * s;
    ctx.lineCap = 'round';
    if (u.weapon === 'sword') {
      ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 3.4 * s;
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 11 * s, hy - 15 * s); ctx.stroke();
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(hx - 4 * s, hy - 2 * s); ctx.lineTo(hx + 4 * s, hy + 3 * s); ctx.stroke();
      if (u.cls === 'knight') { // shield
        ctx.fillStyle = '#2f6fd0';
        ctx.beginPath();
        ctx.moveTo(cx - 19 * s, cy - 8 * s);
        ctx.lineTo(cx - 8 * s, cy - 8 * s);
        ctx.lineTo(cx - 8 * s, cy + 6 * s);
        ctx.quadraticCurveTo(cx - 13.5 * s, cy + 14 * s, cx - 19 * s, cy + 6 * s);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = GOLD; ctx.lineWidth = 1.6 * s; ctx.stroke();
        ctx.fillStyle = GOLD;
        ctx.beginPath(); ctx.arc(cx - 13.5 * s, cy - 1 * s, 2.6 * s, 0, 7); ctx.fill();
      }
    } else if (u.weapon === 'lance') {
      ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3.2 * s;
      ctx.beginPath(); ctx.moveTo(hx - 4 * s, hy + 12 * s); ctx.lineTo(hx + 8 * s, hy - 26 * s); ctx.stroke();
      ctx.fillStyle = '#e8ecf4';
      ctx.beginPath();
      ctx.moveTo(hx + 8 * s, hy - 26 * s);
      ctx.lineTo(hx + 13 * s, hy - 33 * s);
      ctx.lineTo(hx + 12 * s, hy - 23 * s);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7fb069';
      ctx.beginPath();
      ctx.moveTo(hx + 7 * s, hy - 24 * s);
      ctx.lineTo(hx + 17 * s, hy - 20 * s);
      ctx.lineTo(hx + 8 * s, hy - 16 * s);
      ctx.closePath(); ctx.fill();
    } else if (u.weapon === 'bow') {
      ctx.strokeStyle = '#8a5a2e'; ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.arc(hx + 2 * s, hy - 6 * s, 15 * s, -1.25, 1.25);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(240,240,230,0.85)'; ctx.lineWidth = 1.2 * s;
      var a1 = -1.25, a2 = 1.25;
      ctx.beginPath();
      ctx.moveTo(hx + 2 * s + Math.cos(a1) * 15 * s, hy - 6 * s + Math.sin(a1) * 15 * s);
      ctx.lineTo(hx + 2 * s + Math.cos(a2) * 15 * s, hy - 6 * s + Math.sin(a2) * 15 * s);
      ctx.stroke();
    } else if (u.weapon === 'axe') {
      ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3.6 * s;
      ctx.beginPath(); ctx.moveTo(hx - 2 * s, hy + 10 * s); ctx.lineTo(hx + 8 * s, hy - 18 * s); ctx.stroke();
      ctx.fillStyle = '#c9cedb';
      ctx.beginPath();
      ctx.moveTo(hx + 8 * s, hy - 20 * s);
      ctx.quadraticCurveTo(hx + 22 * s, hy - 16 * s, hx + 19 * s, hy - 4 * s);
      ctx.quadraticCurveTo(hx + 13 * s, hy - 8 * s, hx + 7 * s, hy - 8 * s);
      ctx.closePath(); ctx.fill();
    } else { // tome / staff
      ctx.strokeStyle = '#6e4f2a'; ctx.lineWidth = 3 * s;
      ctx.beginPath(); ctx.moveTo(hx, hy + 14 * s); ctx.lineTo(hx + 4 * s, hy - 20 * s); ctx.stroke();
      var glow = 0.6 + 0.4 * Math.sin(t / 240 + u.id);
      ctx.fillStyle = u.weapon === 'staff' ? '#9fe8b0' : '#ffb04e';
      ctx.globalAlpha = glow;
      ctx.beginPath(); ctx.arc(hx + 4 * s, hy - 23 * s, 5 * s, 0, 7); ctx.fill();
      ctx.globalAlpha = 0.3 * glow;
      ctx.beginPath(); ctx.arc(hx + 4 * s, hy - 23 * s, 9.5 * s, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  // ---- HUD -----------------------------------------------------------
  function button(ctx, G, id, x, y, w, h, label, opts) {
    opts = opts || {};
    var hover = G.mouse.x >= x && G.mouse.x <= x + w &&
                G.mouse.y >= y && G.mouse.y <= y + h;
    rr(ctx, x, y, w, h, 8);
    ctx.fillStyle = opts.disabled ? 'rgba(60,64,80,0.7)'
      : opts.primary ? (hover ? '#c9962e' : '#a87c22')
      : hover ? 'rgba(70,78,105,0.95)' : 'rgba(40,46,66,0.92)';
    ctx.fill();
    ctx.strokeStyle = opts.primary ? GOLD : 'rgba(232,182,76,0.5)';
    ctx.lineWidth = 1.5; ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 16,
      opts.disabled ? '#8a8fa3' : '#fff8ea', 'center', true);
    if (!opts.disabled) G.buttons.push({ id: id, x: x, y: y, w: w, h: h });
  }

  function drawTopBar(ctx, G) {
    var st = G.st;
    ctx.fillStyle = 'rgba(16,19,32,0.95)';
    ctx.fillRect(0, 0, 1280, 54);
    ctx.fillStyle = GOLD; ctx.fillRect(0, 54, 1280, 2);
    text(ctx, '⚑ EMBER BANNER', 32, 28, 24, GOLD, 'left', true, 'Georgia,serif');
    if (st) {
      text(ctx, st.title, 300, 20, 16, INK, 'left', true);
      text(ctx, 'Objective: ' + st.objective, 300, 40, 13.5, DIM);
      var phaseTxt = st.over ? (st.over === 'victory' ? 'VICTORY' : 'DEFEAT')
        : st.phase === 'player' ? 'PLAYER PHASE' : 'ENEMY PHASE';
      var pc = st.phase === 'player' && !st.over ? PLAYER_C : ENEMY_C;
      rr(ctx, 1010, 9, 238, 37, 8);
      ctx.fillStyle = 'rgba(30,36,56,0.95)'; ctx.fill();
      ctx.strokeStyle = pc; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, 'TURN ' + Math.max(1, st.turn) + '  ·  ' + phaseTxt,
        1129, 28, 17, pc, 'center', true);
    }
  }

  // Turn-order rail: every living unit, fastest first, acted units dimmed.
  function drawTurnOrder(ctx, G) {
    var st = G.st;
    if (!st) return;
    text(ctx, 'TURN ORDER', 32, 76, 12, DIM, 'left', true);
    var order = ENG.turnOrder(st);
    var x = 118;
    order.forEach(function (u) {
      var w = 58;
      var isSel = G.selected && G.selected.id === u.id;
      rr(ctx, x, 58, w, 38, 7);
      ctx.fillStyle = u.acted ? 'rgba(38,42,58,0.75)'
        : u.side === 'player' ? 'rgba(34,64,110,0.92)' : 'rgba(110,40,36,0.92)';
      ctx.fill();
      ctx.strokeStyle = isSel ? '#ffe28a'
        : u.side === 'player' ? PLAYER_C : ENEMY_C;
      ctx.lineWidth = isSel ? 3 : 1.5; ctx.stroke();
      ctx.save();
      ctx.beginPath(); rr(ctx, x, 58, w, 38, 7); ctx.clip();
      ctx.translate(x + w / 2, 76); ctx.scale(0.52, 0.52);
      drawUnit(ctx, u, 0, 0, G.t, { noDim: true });
      ctx.restore();
      ctx.fillStyle = 'rgba(10,12,20,0.72)';
      ctx.fillRect(x + 8, 84, w - 16, 11);
      text(ctx, 'SPD ' + u.spd, x + w / 2, 90, 9.5, '#fff', 'center', true);
      if (u.acted) text(ctx, '✓', x + w - 9, 66, 13, '#9fe8b0', 'center', true);
      x += w + 5;
    });
    var left = ENG.aliveUnits(st, 'player').filter(function (u) { return !u.acted; }).length;
    var foes = ENG.aliveUnits(st, 'enemy').length;
    text(ctx, 'Your units ready: ' + left + '   ·   Enemies left: ' + foes,
      1248, 76, 14, DIM, 'right', true);
  }

  function statRow(ctx, x, y, label, value, w) {
    text(ctx, label, x, y, 13, DIM, 'left', true);
    text(ctx, String(value), x + w, y, 15, INK, 'right', true);
  }

  function drawUnitCard(ctx, G, u, x, y, w) {
    var c = DATA.CLASSES[u.cls];
    panel(ctx, x, y, w, 196);
    // portrait token
    rr(ctx, x + 12, y + 12, 74, 74, 8);
    ctx.fillStyle = u.side === 'player' ? 'rgba(34,64,110,0.8)' : 'rgba(110,40,36,0.8)';
    ctx.fill();
    ctx.save();
    ctx.beginPath(); rr(ctx, x + 12, y + 12, 74, 74, 8); ctx.clip();
    ctx.translate(x + 49, y + 47); ctx.scale(0.82, 0.82);
    drawUnit(ctx, u, 0, 0, G.t, { noDim: true });
    ctx.restore();
    text(ctx, u.name, x + 98, y + 24, 20, INK, 'left', true, 'Georgia,serif');
    text(ctx, c.name + '  ·  Lv ' + u.level +
      (u.side === 'player' ? '  ·  XP ' + u.xp + '/100' : ''),
      x + 98, y + 46, 13.5, u.side === 'player' ? PLAYER_C : ENEMY_C, 'left', true);
    // HP bar
    var bw = w - 110;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x + 98, y + 58, bw, 14);
    var frac = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = frac > 0.5 ? '#58c94e' : frac > 0.25 ? '#e8b64c' : '#e84c3d';
    ctx.fillRect(x + 98, y + 58, bw * frac, 14);
    ctx.font = '700 12px "Segoe UI",sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText('HP ' + u.hp + ' / ' + u.maxHp, x + 98 + bw / 2, y + 65.5);
    ctx.fillStyle = '#fff';
    ctx.fillText('HP ' + u.hp + ' / ' + u.maxHp, x + 98 + bw / 2, y + 65.5);
    var colW = (w - 36) / 3;
    statRow(ctx, x + 14, y + 100, 'ATK', u.atk, colW - 14);
    statRow(ctx, x + 14 + colW, y + 100, 'DEF', u.def, colW - 14);
    statRow(ctx, x + 14 + colW * 2, y + 100, 'SPD', u.spd, colW - 14);
    statRow(ctx, x + 14, y + 122, 'MOVE', u.move, colW - 14);
    statRow(ctx, x + 14 + colW, y + 122, 'RANGE',
      u.range[0] === u.range[1] ? u.range[0] : u.range[0] + '–' + u.range[1], colW - 14);
    statRow(ctx, x + 14 + colW * 2, y + 122, 'CRIT', u.crit + '%', colW - 14);
    text(ctx, '⚔ ' + u.weapon + '   ✦ ' + c.skill, x + 14, y + 144, 13.5, GOLD, 'left', true);
    wrap(ctx, c.skillText, x + 14, y + 163, w - 28, 12.5, DIM, 16);
    var terr = ENG.terrainAt(G.st, u.x, u.y);
    text(ctx, 'Standing on: ' + terr.name +
      (terr.def ? '  (+' + terr.def + ' DEF' : '') +
      (terr.avo ? ', ' + terr.avo + '% evade)' : terr.def ? ')' : ''),
      x + 14, y + 184, 12, '#9fc4e8');
  }

  function drawForecast(ctx, G, x, y, w) {
    var f = G.forecast;
    panel(ctx, x, y, w, 150, 'rgba(42,26,30,0.95)');
    text(ctx, '⚔ COMBAT FORECAST', x + 14, y + 18, 14, GOLD, 'left', true);
    if (f.fc.tri !== 0) {
      text(ctx, f.fc.tri > 0 ? 'Weapon advantage ▲' : 'Weapon disadvantage ▼',
        x + w - 14, y + 18, 12.5, f.fc.tri > 0 ? '#9fe8b0' : '#ff9a8a', 'right', true);
    }
    function side(u, dmg, hit, crit, doubles, sx, label, hpAfter) {
      text(ctx, label, sx, y + 42, 11, DIM, 'left', true);
      text(ctx, u.name, sx, y + 60, 16, INK, 'left', true);
      // HP bar with the forecast loss shown as a pale segment
      var bw = 100;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(sx, y + 72, bw, 11);
      ctx.fillStyle = 'rgba(255,214,120,0.55)';
      ctx.fillRect(sx, y + 72, bw * Math.max(0, u.hp) / u.maxHp, 11);
      ctx.fillStyle = hpAfter <= 0 ? '#e84c3d' : '#58c94e';
      ctx.fillRect(sx, y + 72, bw * Math.max(0, hpAfter) / u.maxHp, 11);
      text(ctx, 'HP ' + u.hp + ' → ' + Math.max(0, hpAfter), sx + bw + 8, y + 78,
        12.5, hpAfter <= 0 ? '#ff8a7a' : INK, 'left', true);
      text(ctx, 'DMG ' + dmg + (doubles ? ' ×2' : ''), sx, y + 102, 17,
        dmg > 0 ? '#ffd76a' : DIM, 'left', true);
      text(ctx, 'HIT ' + hit + '%   CRIT ' + crit + '%', sx, y + 124, 13, INK);
    }
    var defAfter = f.def.hp - f.fc.dmg * (f.fc.doubles ? 2 : 1);
    var attAfter = f.att.hp - (f.fc.counter && defAfter > 0 ? f.fc.counter.dmg : 0);
    side(f.att, f.fc.dmg, f.fc.hit, f.fc.crit, f.fc.doubles, x + 14, 'ATTACKER', attAfter);
    text(ctx, 'VS', x + w / 2, y + 84, 18, GOLD, 'center', true, 'Georgia,serif');
    if (f.fc.counter) {
      side(f.def, f.fc.counter.dmg, f.fc.counter.hit, f.fc.counter.crit,
        false, x + w / 2 + 34, 'COUNTER', defAfter);
    } else {
      text(ctx, 'DEFENDER', x + w / 2 + 34, y + 42, 11, DIM, 'left', true);
      text(ctx, f.def.name, x + w / 2 + 34, y + 60, 16, INK, 'left', true);
      text(ctx, 'HP ' + f.def.hp + ' → ' + Math.max(0, defAfter),
        x + w / 2 + 34, y + 80, 12.5, defAfter <= 0 ? '#ff8a7a' : INK, 'left', true);
      text(ctx, 'No counter', x + w / 2 + 34, y + 102, 15, '#9fe8b0', 'left', true);
      text(ctx, '(out of range)', x + w / 2 + 34, y + 124, 12.5, DIM);
    }
    if (f.fc.lethal) {
      text(ctx, '☠ LETHAL — click to strike', x + w / 2, y + 140, 13, '#ff8a7a', 'center', true);
    }
  }

  function drawSidePanel(ctx, G) {
    var x = PANEL_X, w = PANEL_W, y = 108;
    var focus = G.hoverUnit || G.selected;
    if (G.forecast) {
      drawForecast(ctx, G, x, y, w);
      y += 160;
    } else if (G.healPreview) {
      panel(ctx, x, y, w, 74, 'rgba(24,44,34,0.95)');
      text(ctx, '✦ MEND FORECAST', x + 14, y + 18, 14, '#9fe8b0', 'left', true);
      text(ctx, G.healPreview.healer.name + ' heals ' + G.healPreview.target.name +
        ' for ' + G.healPreview.amount + ' HP (' + G.healPreview.target.hp +
        ' → ' + (G.healPreview.target.hp + G.healPreview.amount) + ')',
        x + 14, y + 46, 15, INK, 'left', true);
      y += 84;
    }
    if (focus) {
      drawUnitCard(ctx, G, focus, x, y, w);
      y += 206;
    } else {
      panel(ctx, x, y, w, 120);
      text(ctx, 'Select one of your units', x + 16, y + 26, 17, INK, 'left', true);
      wrap(ctx, 'Blue tiles: where it can move. Red tiles: what it can hit. ' +
        'Hover an enemy in range to preview damage, hit chance and counter ' +
        'before you commit. Sword beats axe, axe beats lance, lance beats sword.',
        x + 16, y + 52, w - 32, 13.5, DIM, 19);
      y += 130;
    }
    // hovered-terrain strip (fixed height so buttons never shift):
    // what this tile does for whoever stands on it
    panel(ctx, x, y, w, 34, 'rgba(20,34,30,0.92)');
    if (G.hoverTile && G.st) {
      var terr = ENG.terrainAt(G.st, G.hoverTile.x, G.hoverTile.y);
      var bits = [];
      if (terr.move >= 99) bits.push('impassable');
      else bits.push('move cost ' + terr.move);
      if (terr.def) bits.push('+' + terr.def + ' DEF');
      if (terr.avo) bits.push((terr.avo > 0 ? '+' : '') + terr.avo + '% evade');
      if (terr.heal) bits.push('heals ' + terr.heal + '/turn');
      text(ctx, '⬢ ' + terr.name + ' — ' + bits.join(' · '),
        x + w / 2, y + 17, 13.5, '#bfe8c9', 'center', true);
    } else {
      text(ctx, '⬢ Hover a tile to inspect its terrain',
        x + w / 2, y + 17, 13, DIM, 'center');
    }
    y += 42;
    // action buttons
    var st = G.st;
    var canAct = st && !st.over && st.phase === 'player' && !G.animating;
    if (G.selected && G.movedThisTurn && canAct) {
      button(ctx, G, 'wait', x, y, 206, 44, '✓ Wait (finish unit)', { primary: true });
      button(ctx, G, 'undo', x + 218, y, 206, 44, '↩ Undo move');
      y += 54;
    }
    button(ctx, G, 'endturn', x, y, 206, 48, '⏭ END TURN (E)',
      { primary: true, disabled: !canAct, size: 17 });
    button(ctx, G, 'danger', x + 218, y, 206, 48,
      (G.dangerOn ? '◉' : '◎') + ' Danger zone (D)', { size: 15 });
    y += 58;
    button(ctx, G, 'help', x, y, 134, 38, '? Help (H)', { size: 14 });
    button(ctx, G, 'restart', x + 145, y, 134, 38, '↻ Restart', { size: 14 });
    button(ctx, G, 'mute', x + 290, y, 134, 38, G.muted ? '🔇 Muted' : '🔊 Sound', { size: 14 });
    y += 48;
    // combat log
    var logH = 696 - y;
    if (logH > 60) {
      panel(ctx, x, y, w, logH, 'rgba(18,21,34,0.9)');
      text(ctx, 'BATTLE LOG', x + 14, y + 16, 12, DIM, 'left', true);
      var lines = st ? st.log.slice(0, Math.floor((logH - 34) / 18)) : [];
      lines.forEach(function (line, i) {
        text(ctx, line, x + 14, y + 38 + i * 18, 12.5,
          i === 0 ? INK : 'rgba(184,171,144,0.85)');
      });
    }
  }

  // ---- overlays ------------------------------------------------------
  function drawBackground(ctx, G) {
    var grad = ctx.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, '#141a2e');
    grad.addColorStop(0.6, '#1a2038');
    grad.addColorStop(1, '#10131f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);
    // drifting embers
    for (var i = 0; i < 42; i++) {
      var ex = (hash(i, 7) * 1280 + G.t * 0.012 * (1 + hash(i, 3))) % 1280;
      var ey = 720 - ((hash(i, 11) * 720 + G.t * 0.02 * (0.5 + hash(i, 5))) % 720);
      ctx.fillStyle = 'rgba(255,' + (140 + Math.floor(hash(i, 2) * 80)) + ',60,' +
        (0.25 + 0.5 * Math.abs(Math.sin(G.t / 900 + i))) + ')';
      ctx.beginPath(); ctx.arc(ex, ey, 1.6 + hash(i, 9) * 1.8, 0, 7); ctx.fill();
    }
  }

  function drawTitle(ctx, G) {
    drawBackground(ctx, G);
    // banner pole + cloth
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(640, 58); ctx.lineTo(640, 238); ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(640, 52, 7, 0, 7); ctx.fill();
    ctx.fillStyle = '#a83226';
    ctx.beginPath();
    ctx.moveTo(640, 78);
    ctx.quadraticCurveTo(760, 62 + Math.sin(G.t / 500) * 6, 852, 92);
    ctx.quadraticCurveTo(770, 128, 852, 168);
    ctx.quadraticCurveTo(750, 150, 640, 172);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(712, 118, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#a83226';
    ctx.beginPath(); ctx.arc(712, 118, 10, 0, 7); ctx.fill();
    text(ctx, 'EMBER BANNER', 640, 356, 72, GOLD, 'center', true, 'Georgia,serif');
    text(ctx, 'A turn-based tactics campaign in three chapters', 640, 402, 20, INK, 'center');
    text(ctx, 'Grid movement · weapon triangle · terrain defence · damage forecasts · enemy AI that hunts your healer',
      640, 430, 14.5, DIM, 'center');
    DATA.CHAPTERS.forEach(function (ch, i) {
      var x = 240 + i * 280;
      var locked = i > G.unlocked;
      panel(ctx, x, 460, 256, 142, locked ? 'rgba(30,32,44,0.9)' : 'rgba(28,36,60,0.95)');
      text(ctx, ch.title.split('—')[0].trim(), x + 128, 486, 15, DIM, 'center', true);
      text(ctx, ch.title.split('—')[1].trim(), x + 128, 512, 19, locked ? '#777' : INK,
        'center', true, 'Georgia,serif');
      wrap(ctx, ch.objective, x + 18, 538, 220, 12, DIM, 15);
      if (locked) text(ctx, '🔒 Win the previous chapter', x + 128, 582, 12.5, '#888', 'center');
      else button(ctx, G, 'chapter' + i, x + 28, 564, 200, 30,
        i === 0 ? '▶ Begin campaign' : '▶ Play chapter', { primary: i === 0, size: 14 });
    });
    button(ctx, G, 'difficulty', 520, 618, 240, 34,
      'Difficulty: ' + (G.hard ? 'HARD ☠' : 'Normal'), { size: 14 });
    text(ctx, 'Mouse: select · move · strike    Keys: Tab next unit · E end turn · D danger zone · H help · M mute',
      640, 672, 14, DIM, 'center');
    text(ctx, 'Your six: Ser Brann (Knight) · Odile (Lancer) · Fenwick (Archer) · Sable (Mage) · Mother Ivo (Cleric) · Pip (Rogue)',
      640, 698, 13.5, '#9fc4e8', 'center');
  }

  function dim(ctx) {
    ctx.fillStyle = 'rgba(8,10,18,0.72)';
    ctx.fillRect(0, 0, 1280, 720);
  }
  function drawIntro(ctx, G) {
    dim(ctx);
    var st = G.st;
    panel(ctx, 340, 190, 600, 320);
    text(ctx, st.title, 640, 240, 30, GOLD, 'center', true, 'Georgia,serif');
    wrap(ctx, st.intro, 400, 292, 480, 16, INK, 23);
    text(ctx, 'OBJECTIVE', 640, 392, 13, DIM, 'center', true);
    text(ctx, st.objective, 640, 418, 17, '#ffd76a', 'center', true);
    button(ctx, G, 'begin', 520, 448, 240, 46, '⚔ To battle', { primary: true, size: 18 });
  }
  function drawHelp(ctx, G) {
    dim(ctx);
    panel(ctx, 290, 84, 700, 552);
    text(ctx, 'How to play', 640, 122, 30, GOLD, 'center', true, 'Georgia,serif');
    var lines = [
      ['Goal', 'Win all three chapters. Rout the foe, seize the fort, or bring down Warlord Vesskar. If your whole party falls, the banner falls.'],
      ['Your turn', 'Click a blue-ringed unit: blue tiles are its move range, red tiles what it can strike. Click a tile to move, then click an enemy in range to attack — or Wait. Right-click / Esc undoes a move. Tab cycles ready units, E ends the turn.'],
      ['Forecast', 'Hovering an enemy you can hit shows exact damage, hit % and crit % for both sides, including the counterattack. Nothing is hidden: plan the kill, or walk away.'],
      ['Weapon triangle', 'Sword beats axe, axe beats lance, lance beats sword (+2 damage, +10% hit). Bows strike from 2–3 tiles and cannot counter up close. Tomes ignore half of armour and splash neighbours.'],
      ['Terrain', 'Forest +2 DEF / 20% evade, hill +1 DEF (archers gain range), fort +3 DEF and heals, village heals, shallows leave you exposed. Rivers and ruins block movement; use the bridge.'],
      ['Skills', 'Knight Bulwark, Lancer Charge, Archer High Ground, Mage Splash, Cleric Mend (click a wounded ally), Rogue Backstab. Faster units (SPD +4) strike twice. Kills earn XP; levels carry through the campaign.'],
      ['Enemy AI', 'Raiders focus wounded and soft targets, prefer good terrain, and secure kills. Press D to see every tile they threaten next phase. The Warlord guards his standard until you come close — then he enrages.']
    ];
    var y = 158;
    lines.forEach(function (pair) {
      text(ctx, pair[0], 330, y, 15, GOLD, 'left', true);
      y = wrap(ctx, pair[1], 470, y, 480, 13.5, INK, 18) + 8;
    });
    button(ctx, G, 'closehelp', 540, 578, 200, 42, 'Close (H)', { primary: true });
  }
  function drawEnd(ctx, G) {
    dim(ctx);
    var st = G.st, win = st.over === 'victory';
    panel(ctx, 360, 196, 560, 328);
    text(ctx, win ? '⚑ VICTORY' : '☠ DEFEAT', 640, 256, 44,
      win ? GOLD : '#ff8a7a', 'center', true, 'Georgia,serif');
    text(ctx, win ? st.title + ' — won in ' + Math.max(1, st.turn) + ' turns'
      : 'The Ember Banner falls at ' + st.title.split('—')[1].trim() + '.',
      640, 300, 16, INK, 'center');
    var survivors = ENG.aliveUnits(st, 'player');
    text(ctx, 'Enemies defeated: ' + st.kills + '    ·    Your fallen: ' + st.losses,
      640, 336, 15, DIM, 'center');
    text(ctx, 'Survivors: ' + (survivors.map(function (u) {
      return u.name + ' Lv' + u.level;
    }).join(', ') || 'none'), 640, 364, 12.5, '#9fc4e8', 'center');
    if (win && st.chapter < 2) {
      button(ctx, G, 'next', 470, 404, 340, 48, '▶ Next chapter (levels carry over)',
        { primary: true, size: 16 });
    } else if (win) {
      text(ctx, 'The valley breathes again. The banner stands.', 640, 420, 16, '#ffd76a', 'center', true);
      button(ctx, G, 'title', 520, 448, 240, 44, 'Return to title', { primary: true });
    } else {
      button(ctx, G, 'retry', 470, 404, 160, 48, '↻ Retry', { primary: true });
      button(ctx, G, 'title', 650, 404, 160, 48, 'Title');
    }
    if (win && st.chapter < 2) button(ctx, G, 'title', 560, 464, 160, 38, 'Title', { size: 14 });
  }
  function drawBanner(ctx, G) {
    if (!G.banner || G.t > G.banner.until) return;
    var remain = G.banner.until - G.t;
    var alpha = Math.min(1, remain / 350, (1400 - remain) / 200 + 0.2);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = 'rgba(12,14,24,0.82)';
    ctx.fillRect(0, 300, 1280, 104);
    ctx.fillStyle = GOLD;
    ctx.fillRect(0, 300, 1280, 2); ctx.fillRect(0, 402, 1280, 2);
    text(ctx, G.banner.text, 640, 344, 40, G.banner.color || GOLD,
      'center', true, 'Georgia,serif');
    if (G.banner.sub) text(ctx, G.banner.sub, 640, 382, 16, INK, 'center');
    ctx.globalAlpha = 1;
  }

  // ---- main draw -----------------------------------------------------
  function draw(ctx, G) {
    G.buttons = [];
    if (G.screen === 'title') { drawTitle(ctx, G); return; }
    drawBackground(ctx, G);
    var st = G.st;
    drawTerrain(ctx, st, G.t);
    // danger zone under everything else
    if (G.dangerOn && G.dangerSet) {
      ctx.fillStyle = 'rgba(255,60,50,0.13)';
      G.dangerSet.forEach(function (k) {
        var p = k.split(',');
        ctx.fillRect(BX + (+p[0]) * TILE + 2, BY + (+p[1]) * TILE + 2, TILE - 4, TILE - 4);
      });
    }
    // movement range
    if (G.reach && G.selected && !G.movedThisTurn) {
      G.reach.forEach(function (node, k) {
        var p = k.split(','), x = +p[0], y = +p[1];
        ctx.fillStyle = 'rgba(70,150,255,0.34)';
        ctx.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = 'rgba(140,200,255,0.7)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(BX + x * TILE + 2.5, BY + y * TILE + 2.5, TILE - 5, TILE - 5);
      });
    }
    // attack range (from current tile once moved, else from any move tile)
    if (G.attackSet && G.selected) {
      G.attackSet.forEach(function (k) {
        var p = k.split(','), x = +p[0], y = +p[1];
        ctx.fillStyle = G.movedThisTurn
          ? 'rgba(255,70,55,0.34)' : 'rgba(255,70,55,0.15)';
        ctx.fillRect(BX + x * TILE + 2, BY + y * TILE + 2, TILE - 4, TILE - 4);
        ctx.strokeStyle = 'rgba(255,130,110,0.85)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(BX + x * TILE + 2.5, BY + y * TILE + 2.5, TILE - 5, TILE - 5);
      });
    }
    // path preview to hovered tile
    if (G.pathPreview && G.pathPreview.length > 1) {
      ctx.strokeStyle = 'rgba(255,226,138,0.95)';
      ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      G.pathPreview.forEach(function (p, i) {
        var c = tileCenter(p.x, p.y);
        if (i === 0) ctx.moveTo(c.x, c.y); else ctx.lineTo(c.x, c.y);
      });
      ctx.stroke();
      var end = G.pathPreview[G.pathPreview.length - 1];
      var ec = tileCenter(end.x, end.y);
      ctx.fillStyle = '#ffe28a';
      ctx.beginPath(); ctx.arc(ec.x, ec.y, 7, 0, 7); ctx.fill();
    }
    // hover + cursor outlines
    if (G.hoverTile) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2.5;
      ctx.strokeRect(BX + G.hoverTile.x * TILE + 1.5, BY + G.hoverTile.y * TILE + 1.5,
        TILE - 3, TILE - 3);
    }
    if (G.cursor) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2.5;
      var cxp = BX + G.cursor.x * TILE, cyp = BY + G.cursor.y * TILE;
      [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]].forEach(function (c) {
        ctx.beginPath();
        ctx.moveTo(cxp + c[0] * TILE + c[2] * 14, cyp + c[1] * TILE);
        ctx.lineTo(cxp + c[0] * TILE, cyp + c[1] * TILE);
        ctx.lineTo(cxp + c[0] * TILE, cyp + c[1] * TILE + c[3] * 14);
        ctx.stroke();
      });
    }
    // objective marker: pulsing ring on the fort to seize
    if (st.kind === 'seize' && !st.over) {
      for (var oy = 0; oy < DATA.H; oy++) for (var ox = 0; ox < DATA.W; ox++) {
        if (st.grid[oy][ox] === 'F') {
          var oc = tileCenter(ox, oy);
          ctx.strokeStyle = 'rgba(255,226,138,' +
            (0.55 + 0.45 * Math.sin(G.t / 220)) + ')';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(oc.x, oc.y, 26 + Math.sin(G.t / 220) * 3, 0, 7);
          ctx.stroke();
          text(ctx, 'SEIZE', oc.x, oc.y - 38, 11, '#ffe28a', 'center', true);
        }
      }
    }
    // units, sorted by row for overlap sanity
    var units = ENG.aliveUnits(st).slice().sort(function (a, b) { return a.y - b.y; });
    units.forEach(function (u) {
      var pos = G.animPos[u.id];
      var c = pos || tileCenter(u.x, u.y);
      var targetable = G.targetIds && G.targetIds.indexOf(u.id) >= 0;
      if (targetable) {
        ctx.strokeStyle = 'rgba(255,90,70,' + (0.6 + 0.4 * Math.sin(G.t / 140)) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(c.x, c.y - 4, 27, 0, 7); ctx.stroke();
        text(ctx, '▼', c.x, c.y - 44 + Math.sin(G.t / 180) * 3, 16, '#ff7a66', 'center', true);
      }
      drawUnit(ctx, u, c.x, c.y, G.t, {
        selected: G.selected && G.selected.id === u.id,
        moving: !!pos
      });
    });
    // projectiles
    G.projectiles.forEach(function (p) {
      var k = Math.min(1, (G.t - p.start) / p.dur);
      var x = p.x1 + (p.x2 - p.x1) * k;
      var y = p.y1 + (p.y2 - p.y1) * k - Math.sin(k * Math.PI) * (p.arc || 26);
      if (p.kind === 'arrow') {
        var ang = Math.atan2(p.y2 - p.y1, p.x2 - p.x1);
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(9, 0); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.moveTo(9, -3.5); ctx.lineTo(15, 0); ctx.lineTo(9, 3.5);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = p.kind === 'heal' ? '#9fe8b0' : '#ffb04e';
        ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill();
        ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      }
    });
    // particles
    G.particles.forEach(function (p) {
      var age = (G.t - p.start) / p.life;
      if (age > 1) return;
      ctx.globalAlpha = 1 - age;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x + p.vx * age * 40, p.y + p.vy * age * 40 + age * age * 30,
        p.r * (1 - age * 0.5), 0, 7);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
    drawTopBar(ctx, G);
    drawTurnOrder(ctx, G);
    drawSidePanel(ctx, G);
    // floating combat text
    G.floaters.forEach(function (f) {
      var age = (G.t - f.start) / 1150;
      if (age > 1) return;
      ctx.globalAlpha = age < 0.7 ? 1 : 1 - (age - 0.7) / 0.3;
      var yy = f.y - age * 46;
      ctx.font = '800 ' + (f.big ? 30 : 21) + 'px "Segoe UI",sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(f.text, f.x, yy);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, yy);
      ctx.globalAlpha = 1;
    });
    drawBanner(ctx, G);
    if (G.screen === 'intro') drawIntro(ctx, G);
    if (G.help) drawHelp(ctx, G);
    if (G.screen === 'end') drawEnd(ctx, G);
  }

  root.EMBER_RENDER = {
    draw: draw, tileCenter: tileCenter, tileAt: tileAt,
    drawUnit: drawUnit, TILE: TILE, BX: BX, BY: BY
  };
})(typeof window !== 'undefined' ? window : globalThis);
