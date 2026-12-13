/* ===== ：强力冲刺蘑菇可见分数 + 道具音效最终接管 ===== */

/*
 * 1. 强力冲刺蘑菇：
 * 旧逻辑实际上已经改了 g.score，但基础结算的 650ms 分数动画仍在继续，
 * 动画结束时又把 displayScore 写回“普通结算后的分数”，所以画面看起来像没触发。
 * 这里保留“先普通结算、再提升一名”的设计，在基础动画结束后再做第二段提升动画。
 */
/* Power round feedback is owned by ui/round-feedback.js. */

/*
 * 2. 道具音效：
 * 曾给抽取函数套音效包装，但后面的 /又重写了 globalItemDraw / handDrawItem，
 * 等于把包装整个绕开了。
 * 另外 item_* 没有默认合成音时，未上传自定义音频就会彻底静音。
 * 这里在最终函数层重新接管，并为全部 9 类道具音效提供轻量 WebAudio 兜底。
 */
const ITEM_SOUND_IDS = new Set([
  "item_draw_start",
  "item_draw_tick",
  "item_draw_reveal",
  "item_use",
  "item_attack",
  "item_defend",
  "item_buff",
  "item_status",
  "item_steal",
]);

function itemFallbackTone(
  freq,
  t,
  dur,
  type = "sine",
  gainValue = 0.12,
  endFreq = null,
) {
  if (!audioCtx || !masterGainNode) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq && endFreq > 0) {
    try {
      osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    } catch (e) {}
  }
  gain.gain.setValueAtTime(Math.max(0.001, gainValue), t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain);
  gain.connect(getFxOutput());
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function playItemFallbackSound(slotId) {
  if (!audioCtx || !masterGainNode) return;
  const now = audioCtx.currentTime + 0.004;
  const S = globalThis.IslandSynth;
  if (!S) return;

  switch (slotId) {
    case "item_draw_start":
      S.bubble(340, 660, now, 0.11, 0.14);
      S.marimba(523.25, now + 0.06, 0.14, 0.12, { humanize: false });
      S.bell(783.99, now + 0.12, 0.2, 0.11, 2.0);
      break;

    case "item_draw_tick":
      S.marimba(840 * S.jitter(0.07), now, 0.04, 0.08);
      break;

    case "item_draw_reveal":
      S.bubble(480, 960, now, 0.085, 0.13);
      S.chord([523.25, 659.25, 783.99, 1046.5], now + 0.04, 0.05, 0.34, 0.13, "bell");
      break;

    case "item_use":
      S.bubble(420, 840, now, 0.12, 0.13);
      S.marimba(659.25, now + 0.04, 0.15, 0.11);
      break;

    case "item_attack":
      S.noise(now, 0.11, 0.07, {
        filterType: "bandpass",
        freq: 1800,
        endFreq: 520,
        q: 1.5,
      });
      S.thump(210, 85, now + 0.03, 0.18, 0.17);
      break;

    case "item_defend":
      S.bell(880, now, 0.24, 0.13, 2.5);
      S.bell(1318.51, now + 0.065, 0.32, 0.14, 2.0);
      S.bell(1760, now + 0.13, 0.36, 0.1, 2.0);
      break;

    case "item_buff":
      S.chord([523.25, 659.25, 783.99, 1046.5], now, 0.048, 0.26, 0.12, "bell");
      break;

    case "item_status":
      S.tone(440, now, 0.28, {
        type: "sine",
        gain: 0.11,
        endFreq: 740,
        attack: 0.015,
      });
      S.bell(987.77, now + 0.08, 0.3, 0.09, 2.5);
      break;

    case "item_steal":
      S.bubble(820, 420, now, 0.12, 0.12);
      S.bubble(460, 760, now + 0.11, 0.14, 0.12);
      break;
  }
}

async function playItemSoundBindingHook(slotId) {
  if (!ITEM_SOUND_IDS.has(slotId)) {
    return false;
  }

  try {
    /* 先尝试加载用户上传/导入的自定义道具音效。 */
    if (
      !customFxBuffers?.[slotId] &&
      !fxSoundsLoaded &&
      typeof loadFxSounds === "function"
    ) {
      await loadFxSounds();
    }
    await getAudioContext();

    const custom = customFxBuffers?.[slotId];
    if (custom) {
      const source = audioCtx.createBufferSource();
      source.buffer = custom;
      source.connect(getFxOutput());
      source.start(0);
      return true;
    }

    /* 没有自定义资源也必须有声音。 */
    playItemFallbackSound(slotId);
    return true;
  } catch (e) {
    try {
      await getAudioContext();
      playItemFallbackSound(slotId);
    } catch (_) {}
    return true;
  }
}
