// EMBER BANNER — WebAudio synth: every sound is generated, no audio files.
(function (root) {
  'use strict';
  var ctx = null, muted = false;
  function ensure() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (muted || !ensure()) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, delay) {
    if (muted || !ensure()) return;
    var t = ctx.currentTime + (delay || 0);
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource(); src.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq || 900;
    var g = ctx.createGain(); g.gain.value = vol || 0.15;
    src.connect(f); f.connect(g); g.connect(ctx.destination);
    src.start(t);
  }
  var SFX = {
    select: function () { tone(660, 0.07, 'triangle', 0.06, 880); },
    move: function () { noise(0.05, 0.05, 500); },
    confirm: function () { tone(523, 0.09, 'triangle', 0.08); tone(784, 0.12, 'triangle', 0.08, null, 0.07); },
    cancel: function () { tone(392, 0.09, 'triangle', 0.06, 262); },
    swing: function () { noise(0.14, 0.12, 1600); },
    hit: function () { noise(0.12, 0.2, 700); tone(140, 0.16, 'square', 0.08, 70); },
    crit: function () { noise(0.2, 0.25, 2200); tone(880, 0.22, 'sawtooth', 0.07, 220); },
    miss: function () { noise(0.16, 0.08, 2600); },
    bow: function () { tone(1200, 0.12, 'sine', 0.05, 500); noise(0.08, 0.06, 3000); },
    magic: function () { tone(300, 0.35, 'sawtooth', 0.05, 1200); noise(0.3, 0.08, 1100); },
    heal: function () { [659, 880, 1175].forEach(function (f, i) { tone(f, 0.22, 'sine', 0.07, null, i * 0.09); }); },
    death: function () { tone(220, 0.5, 'triangle', 0.12, 55); noise(0.35, 0.1, 400); },
    levelup: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.18, 'triangle', 0.09, null, i * 0.08); }); },
    horn: function () { tone(196, 0.45, 'sawtooth', 0.06); tone(294, 0.45, 'sawtooth', 0.05, null, 0.05); },
    enemyHorn: function () { tone(147, 0.5, 'sawtooth', 0.07); tone(155, 0.5, 'sawtooth', 0.06, null, 0.05); },
    victory: function () { [392, 523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.35, 'triangle', 0.1, null, i * 0.13); }); },
    defeat: function () { [392, 370, 349, 262].forEach(function (f, i) { tone(f, 0.4, 'triangle', 0.09, null, i * 0.16); }); }
  };
  root.EMBER_AUDIO = {
    play: function (name) { if (SFX[name]) SFX[name](); },
    toggleMute: function () { muted = !muted; return muted; },
    isMuted: function () { return muted; },
    unlock: ensure
  };
})(typeof window !== 'undefined' ? window : globalThis);
