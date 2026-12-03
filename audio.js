// Pocket Duel — short, locally synthesized cues. No audio files are fetched.
window.DuelAudio = (() => {
  let context;
  let output;
  let noiseBuffer;
  let muted = false;
  try { muted = localStorage.getItem('pocketDuelMuted') === 'yes'; } catch {}

  function unlock() {
    if (muted) return;
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        context = new Audio({ latencyHint: 'interactive' });
        output = context.createGain();
        output.gain.value = 0.32;
        output.connect(context.destination);
        noiseBuffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.5), context.sampleRate);
        const samples = noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch { /* The game also runs with sound unavailable. */ }
  }

  function onGesture(event) { if (event.isTrusted) unlock(); }
  window.addEventListener('pointerdown', onGesture, { passive: true });
  window.addEventListener('keydown', onGesture, { passive: true });

  function setMuted(value) {
    muted = Boolean(value);
    try { localStorage.setItem('pocketDuelMuted', muted ? 'yes' : 'no'); } catch {}
    if (!muted) unlock();
    if (output) output.gain.setTargetAtTime(muted ? 0 : 0.32, context.currentTime, 0.008);
  }

  function envelope(at, duration, level) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    gain.connect(output);
    return gain;
  }

  function note(pitch, endPitch, duration, level, delay = 0, wave = 'sine') {
    const at = context.currentTime + delay;
    const source = context.createOscillator();
    source.type = wave;
    source.frequency.setValueAtTime(pitch, at);
    source.frequency.exponentialRampToValueAtTime(endPitch, at + duration);
    const gain = envelope(at, duration, level);
    source.connect(gain);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(at);
    source.stop(at + duration);
  }

  function swish(from, to, duration, level) {
    const at = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.9;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    const gain = envelope(at, duration, level);
    source.connect(filter).connect(gain);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    source.start(at);
    source.stop(at + duration);
  }

  const cues = {
    light: () => swish(4300, 1250, 0.12, 0.6),
    heavy: () => swish(2700, 370, 0.2, 0.85),
    dodge: () => swish(900, 360, 0.12, 0.6),
    bossHit: () => { note(160, 63, 0.12, 0.7); swish(3500, 860, 0.08, 0.65); },
    windup: () => note(118, 198, 0.22, 0.27, 0, 'triangle'),
    sweep: () => swish(1900, 270, 0.24, 0.9),
    slam: () => { note(128, 45, 0.27, 0.75); swish(660, 190, 0.2, 0.85); },
    blocked: () => { note(970, 860, 0.16, 0.24); note(1610, 1330, 0.12, 0.14); },
    guardBreak: () => { swish(2300, 510, 0.24, 0.8); note(210, 86, 0.23, 0.38, 0, 'triangle'); },
    playerHit: () => note(185, 68, 0.17, 0.52, 0, 'triangle'),
    won: () => [330, 392, 494].forEach((hz, i) => note(hz, hz, 0.3, 0.28, i * 0.11)),
    lost: () => [175, 147, 111].forEach((hz, i) => note(hz, hz * 0.9, 0.28, 0.29, i * 0.13))
  };

  function playEvents(events) {
    if (muted || document.hidden || !context || context.state !== 'running') return;
    for (const event of events) {
      if (Object.hasOwn(cues, event)) cues[event]();
    }
  }

  return { unlock, playEvents, setMuted, get muted() { return muted; } };
})();
