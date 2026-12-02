function menuSecPerBeat() {
  return 60 / Math.max(40, Number(menuCfg.bpm) || 130);
}

function menuLoopSpan() {
  const startBeat = Math.max(1, Number(menuCfg.loopStartBeat) || 1);
  const endBeat = Math.max(startBeat + 4, Number(menuCfg.loopEndBeat) || 33);
  return {
    startBeat,
    endBeat,
    startSec: (startBeat - 1) * menuSecPerBeat(),
    endSec: (endBeat - 1) * menuSecPerBeat(),
  };
}

/* 欢迎页的 6 条音轨是同一首音乐的分阶段 stem，必须共享完全一致的循环终点。
   浏览器解码 MP3/AAC 时，个别文件可能比工程设定短几十毫秒；旧逻辑会把那一轨的
   loopEnd 单独提前到文件末尾，经过一次循环后再切换阶段便会出现轻微抢拍。
   这里只补齐“接近标准长度”的欢迎音轨，不影响历史、档案、设置或比赛 BGM。 */
function normalizeWelcomeLoopBuffer(key, buf) {
  if (!buf || !/^welcome_[1-6]$/.test(key) || !audioCtx) return buf;
  const targetEnd = menuLoopSpan().endSec;
  const missing = targetEnd - buf.duration;
  const maxRepair = Math.min(0.35, menuSecPerBeat() * 0.75);
  if (!(missing > 0.0005 && missing <= maxRepair)) return buf;

  try {
    const sampleRate = buf.sampleRate || audioCtx.sampleRate;
    const targetLength = Math.ceil(targetEnd * sampleRate) + 1;
    const fixed = audioCtx.createBuffer(
      buf.numberOfChannels,
      targetLength,
      sampleRate,
    );
    for (let ch = 0; ch < buf.numberOfChannels; ch++) {
      fixed.getChannelData(ch).set(buf.getChannelData(ch));
    }
    return fixed;
  } catch (_) {
    return buf;
  }
}

function menuEnsureGraph() {
  if (!audioCtx) return false;
  if (!menuBgm.outGain) {
    menuBgm.outGain = audioCtx.createGain();
    menuBgm.outGain.gain.setValueAtTime(0.7, audioCtx.currentTime);
    menuBgm.outGain.connect(musicGainNode);
  }
  return true;
}

/* 加载一轨：仅读取 IndexedDB 用户上传音频（bgm_menu_<key>），未上传保持静音；并发加载去重 */
