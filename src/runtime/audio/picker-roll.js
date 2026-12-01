let rollLoopNode = null;
let rollLoopGain = null;
let cachedRollLoopBuffer = null;
let cachedRollLoopSampleRate = 0;

function makeRollLoopBuffer() {
  if (!audioCtx) return null;
  const sr = audioCtx.sampleRate;
  if (cachedRollLoopBuffer && cachedRollLoopSampleRate === sr) {
    return cachedRollLoopBuffer;
  }
  const dur = 0.5;
  const buf = audioCtx.createBuffer(1, Math.floor(sr * dur), sr);
  const d = buf.getChannelData(0);
  const steps = 8;
  for (let i = 0; i < d.length; i++) {
    const t = i / sr;
    const step = Math.floor(t / (dur / steps));
    const inStep = t - step * (dur / steps);
    if (inStep < 0.03) {
      d[i] = (Math.random() * 2 - 1) * (1 - inStep / 0.03) * 0.6;
    } else {
      d[i] = (Math.random() * 2 - 1) * 0.08;
    }
  }
  cachedRollLoopBuffer = buf;
  cachedRollLoopSampleRate = sr;
  return buf;
}

function startRollLoop() {
  if (!audioCtx) return;
  if (rollLoopNode) {
    try {
      rollLoopNode.stop();
    } catch (e) {}
    try {
      rollLoopNode.disconnect();
    } catch (e) {}
    try {
      rollLoopGain?.disconnect();
    } catch (e) {}
    rollLoopNode = null;
    rollLoopGain = null;
  }
  try {
    const buffer = selectFxBuffer("roll_loop") || makeRollLoopBuffer();
    if (!buffer) return;
    rollLoopGain = audioCtx.createGain();
    rollLoopGain.connect(getFxOutput());
    const now = audioCtx.currentTime;
    rollLoopGain.gain.setValueAtTime(0, now);
    rollLoopGain.gain.linearRampToValueAtTime(0.5, now + 0.05);
    rollLoopNode = audioCtx.createBufferSource();
    rollLoopNode.buffer = buffer;
    rollLoopNode.loop = true;
    rollLoopNode.connect(rollLoopGain);
    rollLoopNode.start(now);
  } catch (e) {}
}

function stopRollLoop(cb) {
  const node = rollLoopNode;
  const gain = rollLoopGain;
  rollLoopNode = null;
  rollLoopGain = null;
  if (!node || !audioCtx) {
    if (cb) cb();
    return;
  }
  try {
    const now = audioCtx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(
      Math.max(0.0001, gain.gain.value || 0.5),
      now,
    );
    gain.gain.linearRampToValueAtTime(0.0001, now + 0.1);
  } catch (e) {}
  setTimeout(() => {
    try {
      node.stop();
    } catch (e) {}
    try {
      node.disconnect();
    } catch (e) {}
    try {
      gain?.disconnect();
    } catch (e) {}
    if (cb) cb();
  }, 160);
}

/* ---------- 界面壁纸（独立 IndexedDB，避免混入音频包导出） ---------- */
