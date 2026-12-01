/* ===== ：道具定格瞬间停止抽取音效 =====
   实际全局/举手抽取都在 3000ms 定格，但 的音效床按 3600ms 运行，
   因而画面已经定格，滚动音还会继续约 0.6 秒。
   现在音效完全以实际 3000ms 定格点为准，并主动停止仍在播放的自定义抽取音频。 */

let activeDrawSources = new Set();
let drawTickTimer = null;
let drawRevealTimer = null;
let drawAudioGeneration = 0;

function stopActiveDrawAudio() {
  drawAudioGeneration++;
  if (drawTickTimer) {
    clearInterval(drawTickTimer);
    drawTickTimer = null;
  }
  if (drawRevealTimer) {
    clearTimeout(drawRevealTimer);
    drawRevealTimer = null;
  }

  activeDrawSources.forEach((src) => {
    try {
      src.stop(0);
    } catch (e) {}
    try {
      src.disconnect();
    } catch (e) {}
  });
  activeDrawSources.clear();
}

/* 对“启动 / 滚动刻度”使用可主动停止的 BufferSource。
   若没有自定义音频，则继续使用原来的短 WebAudio 合成音。 */
async function playTrackedDrawSound(slotId, generation) {
  try {
    if (generation !== drawAudioGeneration) return;

    if (
      !customFxBuffers?.[slotId] &&
      !fxSoundsLoaded &&
      typeof loadFxSounds === "function"
    ) {
      await loadFxSounds();
    }
    if (generation !== drawAudioGeneration) return;

    await getAudioContext();
    if (generation !== drawAudioGeneration) return;

    const custom = customFxBuffers?.[slotId];
    if (custom) {
      const source = audioCtx.createBufferSource();
      source.buffer = custom;
      source.connect(getFxOutput());
      activeDrawSources.add(source);
      source.onended = () => activeDrawSources.delete(source);
      source.start(0);
      return;
    }

    /* fallback 音本身极短，不需要专门 stop。 */
    if (typeof playItemFallbackSound === "function") {
      playItemFallbackSound(slotId);
    } else {
      playSound(slotId);
    }
  } catch (e) {}
}

function finishDrawAudio(generation) {
  if (generation !== drawAudioGeneration) return;

  /* 定格的这一刻先停掉所有抽取启动/滚动声。 */
  if (drawTickTimer) {
    clearInterval(drawTickTimer);
    drawTickTimer = null;
  }
  activeDrawSources.forEach((src) => {
    try {
      src.stop(0);
    } catch (e) {}
    try {
      src.disconnect();
    } catch (e) {}
  });
  activeDrawSources.clear();

  /* 然后只播放一次“定格”音效。 */
  playSound("item_draw_reveal");
}
