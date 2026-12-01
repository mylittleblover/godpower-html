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
  const now = audioCtx.currentTime + 0.005;

  switch (slotId) {
    case "item_draw_start":
      itemFallbackTone(330, now, 0.12, "square", 0.1, 660);
      itemFallbackTone(660, now + 0.11, 0.16, "square", 0.09, 990);
      break;

    case "item_draw_tick":
      itemFallbackTone(1250, now, 0.035, "square", 0.045, 1550);
      break;

    case "item_draw_reveal":
      [523.25, 659.25, 783.99].forEach((f, i) =>
        itemFallbackTone(f, now + i * 0.055, 0.28, "triangle", 0.09),
      );
      break;

    case "item_use":
      itemFallbackTone(220, now, 0.18, "sawtooth", 0.08, 880);
      break;

    case "item_attack":
      itemFallbackTone(180, now, 0.15, "sawtooth", 0.13, 70);
      itemFallbackTone(95, now + 0.035, 0.2, "square", 0.08, 55);
      break;

    case "item_defend":
      itemFallbackTone(880, now, 0.16, "triangle", 0.1, 1320);
      itemFallbackTone(1320, now + 0.08, 0.2, "triangle", 0.08, 1760);
      break;

    case "item_buff":
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
        itemFallbackTone(f, now + i * 0.045, 0.22, "sine", 0.075),
      );
      break;

    case "item_status":
      itemFallbackTone(440, now, 0.34, "triangle", 0.075, 880);
      itemFallbackTone(660, now + 0.07, 0.34, "sine", 0.055, 1320);
      break;

    case "item_steal":
      itemFallbackTone(900, now, 0.16, "triangle", 0.075, 360);
      itemFallbackTone(420, now + 0.13, 0.18, "square", 0.06, 720);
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
