/* ===== ：独立音效音量 =====
   音频链路：
   BGM --------------> masterGain -> 输出
   音效 -> fxGain ----> masterGain -> 输出
   因此“主音量”仍控制全部声音，而“音效音量”只控制音效。 */

if (!Number.isFinite(Number(state.sfxVolume))) {
  state.sfxVolume = parseFloat(STORAGE.get("politics_sfx_volume", "1"));
}
state.sfxVolume = Math.max(0, Math.min(1, Number(state.sfxVolume) || 0));

let fxGainNode = null;
let fxWarmFilterNode = null;
let fxLimiterNode = null;

function getFxOutput() {
  if (!audioCtx || !masterGainNode) return masterGainNode;

  if (!fxGainNode) {
    fxGainNode = audioCtx.createGain();
    fxGainNode.gain.setValueAtTime(state.sfxVolume, audioCtx.currentTime);
    try {
      if (
        typeof audioCtx.createBiquadFilter === "function" &&
        typeof audioCtx.createDynamicsCompressor === "function"
      ) {
        fxWarmFilterNode = audioCtx.createBiquadFilter();
        fxWarmFilterNode.type = "lowpass";
        fxWarmFilterNode.frequency.setValueAtTime(6400, audioCtx.currentTime);
        fxWarmFilterNode.Q.setValueAtTime(0.55, audioCtx.currentTime);

        fxLimiterNode = audioCtx.createDynamicsCompressor();
        fxLimiterNode.threshold.setValueAtTime(-14, audioCtx.currentTime);
        fxLimiterNode.knee.setValueAtTime(18, audioCtx.currentTime);
        fxLimiterNode.ratio.setValueAtTime(5, audioCtx.currentTime);
        fxLimiterNode.attack.setValueAtTime(0.004, audioCtx.currentTime);
        fxLimiterNode.release.setValueAtTime(0.14, audioCtx.currentTime);

        fxGainNode.connect(fxWarmFilterNode);
        fxWarmFilterNode.connect(fxLimiterNode);
        fxLimiterNode.connect(masterGainNode);
      } else {
        fxGainNode.connect(masterGainNode);
      }
    } catch (_) {
      fxGainNode.connect(masterGainNode);
    }
  }
  return fxGainNode;
}

function updateSfxVolume(vol) {
  state.sfxVolume = Math.max(0, Math.min(1, parseFloat(vol) || 0));

  const label = document.getElementById("sfxVolLabel");
  if (label) label.textContent = `${Math.round(state.sfxVolume * 100)}%`;

  if (audioCtx && masterGainNode) {
    const node = getFxOutput();
    if (node) {
      const now = audioCtx.currentTime;
      try {
        node.gain.cancelScheduledValues(now);
        node.gain.setValueAtTime(state.sfxVolume, now);
      } catch (e) {}
    }
  }

  STORAGE.set("politics_sfx_volume", state.sfxVolume);
  if (typeof saveState === "function" && window.classroomReady) saveState();
}

/* 在“音效与音乐”页中，紧跟主音量增加独立音效音量。 */
function installSfxVolumeSlider() {
  const pane = document.getElementById("settingsPane_sound");
  if (!pane || document.getElementById("cfgSfxVolume")) return;

  const master = document.getElementById("cfgMasterVolume");
  const masterRow = master?.closest(".setting-item");

  const row = document.createElement("div");
  row.className = "setting-item";
  row.id = "sfxVolumeRow";
  row.innerHTML = `
    <span class="setting-label">
      音效音量
      (<span id="sfxVolLabel">${Math.round(state.sfxVolume * 100)}%</span>)
    </span>
    <input
      type="range"
      id="cfgSfxVolume"
      class="settings-range"
      min="0"
      max="1"
      step="0.05"
      value="${state.sfxVolume}"
      oninput="updateSfxVolume(this.value)"
    >
  `;

  if (masterRow && masterRow.parentNode === pane) {
    masterRow.insertAdjacentElement("afterend", row);
  } else {
    pane.prepend(row);
  }
}

/* 设置同步时也同步独立音效音量。 */
function syncSfxVolumeControl() {
  installSfxVolumeSlider();

  const slider = document.getElementById("cfgSfxVolume");
  const label = document.getElementById("sfxVolLabel");
  if (slider) slider.value = state.sfxVolume;
  if (label) label.textContent = `${Math.round(state.sfxVolume * 100)}%`;
}

/* saveState 继续保存旧数据，同时补存音效音量。 */
if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    () => setTimeout(installSfxVolumeSlider, 450),
    { once: true },
  );
} else {
  setTimeout(installSfxVolumeSlider, 0);
}
