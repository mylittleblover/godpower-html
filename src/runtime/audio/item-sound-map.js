/* ===== ：28 种道具独立音效 =====
   抽取启动 / 滚动 / 定格和“防御成功”仍保留为公共事件音效；
   每一种具体道具的发动音效则完全拆分，可分别上传、试听、还原。 */

const PER_ITEM_SOUND_IDS = new Set(ITEM_KEYS.map((k) => `item_${k}`));

const GENERIC_ITEM_USE_SOUNDS = new Set([
  "item_use",
  "item_attack",
  "item_buff",
  "item_status",
  "item_steal",
]);

/* 28 种 MKWorld 道具「一物一拟音」Animal Island 暖声物理合成兜底：
   每种道具对应专属材质与动作意象，未上传自定义音频时自动发声。 */
function playPerItemFallback(key) {
  if (!audioCtx || !masterGainNode) return;
  const S = globalThis.IslandSynth;
  if (!S) return;
  const now = audioCtx.currentTime + 0.004;

  switch (key) {
    case "coin":
      S.bell(1046.5, now, 0.18, 0.13, 2.0);
      S.bell(1567.98, now + 0.065, 0.3, 0.15, 2.0);
      break;
    case "mushroom":
      S.bubble(320, 880, now, 0.16, 0.15);
      S.marimba(783.99, now + 0.07, 0.18, 0.12, { humanize: false });
      break;
    case "triple_mushroom":
      [0, 0.065, 0.13].forEach((d, idx) => {
        S.bubble(340 + idx * 80, 760 + idx * 140, now + d, 0.12, 0.12);
      });
      break;
    case "coin_shell":
      S.noise(now, 0.14, 0.06, {
        filterType: "bandpass",
        freq: 1500,
        endFreq: 3200,
        q: 1.5,
      });
      S.chord([987.77, 1318.51, 1567.98, 1975.53], now + 0.03, 0.045, 0.28, 0.11, "bell");
      break;
    case "question":
      S.thump(220, 140, now, 0.07, 0.13);
      S.bell(987.77, now + 0.03, 0.18, 0.12, 2.0);
      S.bell(1318.51, now + 0.1, 0.28, 0.14, 2.0);
      break;
    case "item_box":
      S.bubble(420, 860, now, 0.1, 0.13);
      S.chord([587.33, 739.99, 880, 1174.66], now + 0.05, 0.045, 0.28, 0.11, "bell");
      break;
    case "green":
      S.noise(now, 0.1, 0.06, { filterType: "bandpass", freq: 1400, endFreq: 700, q: 1.8 });
      S.marimba(540, now + 0.03, 0.11, 0.15, { endFreq: 310, humanize: false });
      S.thump(190, 110, now + 0.07, 0.12, 0.14);
      break;
    case "triple_green":
      [0, 0.075, 0.15].forEach((d, idx) => {
        S.marimba(520 + idx * 60, now + d, 0.09, 0.13, { endFreq: 320, humanize: false });
      });
      break;
    case "red":
      S.tone(620, now, 0.14, { type: "sine", gain: 0.12, endFreq: 980, attack: 0.004 });
      S.noise(now + 0.04, 0.12, 0.07, { filterType: "bandpass", freq: 2200, endFreq: 680, q: 1.5 });
      S.thump(220, 92, now + 0.11, 0.16, 0.16);
      break;
    case "triple_red":
      [0, 0.07, 0.14].forEach((d, idx) => {
        S.tone(600 + idx * 90, now + d, 0.09, { type: "sine", gain: 0.1, endFreq: 980 + idx * 90 });
      });
      S.thump(230, 95, now + 0.18, 0.16, 0.16);
      break;
    case "banana":
      S.tone(720, now, 0.18, { type: "sine", gain: 0.13, endFreq: 240, attack: 0.004 });
      S.bubble(260, 420, now + 0.14, 0.08, 0.11);
      break;
    case "triple_banana":
      [0, 0.08, 0.16].forEach((d, idx) => {
        S.tone(760 - idx * 70, now + d, 0.12, { type: "sine", gain: 0.11, endFreq: 260 });
      });
      break;
    case "horn":
      S.brass(311.13, now, 0.34, 0.14);
      S.brass(466.16, now + 0.015, 0.34, 0.13);
      S.thump(160, 68, now, 0.25, 0.18);
      break;
    case "bomb":
      S.noise(now, 0.16, 0.06, { filterType: "highpass", freq: 3200, endFreq: 5200, q: 1.1 });
      S.thump(150, 44, now + 0.14, 0.32, 0.22);
      S.noise(now + 0.14, 0.24, 0.12, { filterType: "lowpass", freq: 1200, endFreq: 260, q: 0.9 });
      break;
    case "hammer":
      S.noise(now, 0.09, 0.06, { filterType: "bandpass", freq: 1100, endFreq: 420, q: 1.4 });
      S.thump(240, 72, now + 0.06, 0.16, 0.19);
      S.marimba(310, now + 0.07, 0.14, 0.13, { humanize: false });
      break;
    case "spiny":
      S.tone(920, now, 0.13, { type: "triangle", gain: 0.12, endFreq: 1380, filterFreq: 3200 });
      S.tone(1380, now + 0.12, 0.14, { type: "triangle", gain: 0.12, endFreq: 420, filterFreq: 2800 });
      S.thump(165, 48, now + 0.23, 0.3, 0.22);
      S.noise(now + 0.23, 0.2, 0.1, { filterType: "lowpass", freq: 1400, endFreq: 300 });
      break;
    case "fire_flower":
      S.noise(now, 0.2, 0.09, { filterType: "bandpass", freq: 900, endFreq: 2600, q: 1.2 });
      S.bubble(480, 960, now + 0.04, 0.13, 0.12);
      S.marimba(698.46, now + 0.09, 0.15, 0.11);
      break;
    case "ice_flower":
      S.chord([1318.51, 1567.98, 2093.0, 2637.02], now, 0.032, 0.28, 0.09, "bell");
      S.noise(now, 0.12, 0.05, { filterType: "highpass", freq: 4200, q: 1.8 });
      break;
    case "boomerang_flower":
      S.noise(now, 0.26, 0.08, { filterType: "bandpass", freq: 720, endFreq: 2400, q: 2.2 });
      S.tone(360, now, 0.14, { type: "sine", gain: 0.1, endFreq: 720 });
      S.tone(720, now + 0.13, 0.16, { type: "sine", gain: 0.1, endFreq: 340 });
      break;
    case "kamek":
      S.chord([587.33, 698.46, 880, 1108.73, 1396.91], now, 0.04, 0.3, 0.1, "bell");
      S.bubble(520, 1040, now + 0.08, 0.16, 0.1);
      break;
    case "lightning":
      S.noise(now, 0.14, 0.12, { filterType: "bandpass", freq: 3800, endFreq: 1400, q: 1.6 });
      S.noise(now + 0.09, 0.34, 0.12, { filterType: "lowpass", freq: 950, endFreq: 180, q: 0.8 });
      S.thump(140, 42, now + 0.08, 0.34, 0.2);
      break;
    case "blooper":
      S.noise(now, 0.14, 0.08, { filterType: "bandpass", freq: 1100, endFreq: 480, q: 1.5 });
      S.bubble(540, 220, now, 0.12, 0.13);
      S.bubble(380, 180, now + 0.08, 0.14, 0.12);
      break;
    case "boo":
      S.tone(540, now, 0.22, { type: "sine", gain: 0.11, endFreq: 760, attack: 0.025 });
      S.tone(760, now + 0.16, 0.22, { type: "sine", gain: 0.1, endFreq: 480, attack: 0.015 });
      S.bell(1174.66, now + 0.12, 0.24, 0.07, 2.5);
      break;
    case "feather":
      S.noise(now, 0.12, 0.05, { filterType: "highpass", freq: 2800, endFreq: 4800, q: 1.2 });
      S.chord([783.99, 1046.5, 1318.51], now + 0.02, 0.045, 0.24, 0.1, "bell");
      break;
    case "star":
      S.chord([783.99, 987.77, 1174.66, 1567.98, 1975.53], now, 0.045, 0.34, 0.12, "bell");
      S.marimba(523.25, now, 0.2, 0.11, { humanize: false });
      break;
    case "mega":
      S.thump(120, 240, now, 0.22, 0.18);
      S.brass(261.63, now + 0.06, 0.32, 0.13);
      S.brass(392.0, now + 0.12, 0.32, 0.13);
      break;
    case "bullet":
      S.noise(now, 0.26, 0.1, { filterType: "bandpass", freq: 520, endFreq: 2800, q: 1.1 });
      S.thump(170, 58, now, 0.24, 0.2);
      S.tone(240, now + 0.04, 0.24, { type: "triangle", gain: 0.11, endFreq: 680, filterFreq: 1900 });
      break;
    case "power":
      S.bubble(360, 920, now, 0.14, 0.14);
      S.chord([587.33, 880, 1174.66, 1479.98], now + 0.06, 0.048, 0.32, 0.12, "bell");
      break;
    default:
      S.marimba(587.33, now, 0.14, 0.12);
      S.bell(880, now + 0.06, 0.2, 0.1, 2.0);
      break;
  }
}

/* 独立道具音效钩子：
   1. 具体 item_xxx -> 读取该道具独立上传音频；
   2. 没上传 -> 播放该道具自己的合成兜底；
   3. 旧的“发动通用/攻击/强化/状态/偷取”不再叠加播放。 */
async function playPerItemSoundHook(slotId) {
  if (GENERIC_ITEM_USE_SOUNDS.has(slotId)) {
    return true;
  }

  if (!PER_ITEM_SOUND_IDS.has(slotId)) {
    return false;
  }

  try {
    if (
      !customFxBuffers?.[slotId] &&
      !fxSoundsLoaded &&
      typeof loadFxSounds === "function"
    ) {
      await loadFxSounds();
    }
    await getAudioContext();

    const custom = selectFxBuffer(slotId);
    if (custom) {
      const source = audioCtx.createBufferSource();
      source.buffer = custom;
      source.connect(getFxOutput());
      source.start(0);
      return true;
    }

    playPerItemFallback(slotId.slice(5));
    return true;
  } catch (e) {
    try {
      await getAudioContext();
      playPerItemFallback(slotId.slice(5));
    } catch (_) {}
    return true;
  }
}

/* 设置页重做：
   公共事件音效仅留下抽取三件套 + 防御成功；
   下面单独列出 26 个道具，每一个都可独立试听 / 上传 / 还原。 */
const itemFxSoundSigCache = new WeakMap();
function renderItemFxSoundList() {
  const box = document.getElementById("itemFxSoundList");
  if (!box) return;

  const common = [
    { id: "item_draw_start", name: "道具抽取 · 启动", desc: "所有道具共用" },
    { id: "item_draw_tick", name: "道具抽取 · 滚动刻度", desc: "所有道具共用" },
    { id: "item_draw_reveal", name: "道具抽取 · 定格", desc: "所有道具共用" },
    { id: "item_defend", name: "道具防御 · 成功", desc: "统一防御提示音" },
  ];

  const slotSig = (id) => {
    const vars = customFxVariants[id];
    const customIcon = state?.itemGlobal?.customIcons?.[id.slice(5)];
    const customTag = customIcon
      ? `${customIcon.length}:${customIcon.slice(-16)}`
      : "0";
    return `${id}:${customFxBuffers[id] ? 1 : 0}:${hasSound("fx_" + id) ? 1 : 0}:${Array.isArray(vars) ? vars.map((v) => `${v?.id || ""}:${v?.name || ""}`).join(",") : ""}:${customTag}`;
  };
  const sigParts = [ITEM_KEYS.length];
  for (let i = 0; i < common.length; i++) sigParts.push(slotSig(common[i].id));
  for (let i = 0; i < ITEM_KEYS.length; i++)
    sigParts.push(slotSig(`item_${ITEM_KEYS[i]}`));
  const listSig = sigParts.join("|");
  const prevSig = itemFxSoundSigCache.get(box);
  if (prevSig?.sig === listSig && prevSig.firstChild === box.firstChild) return;

  const rowHtml = (id, name, desc, visual = "") => {
    const custom =
      !!customFxBuffers[id] ||
      !!customFxVariants[id]?.length ||
      hasSound("fx_" + id);
    const itemClass = visual ? " item-sound-card" : "";
    const description = visual
      ? `<div class="sound-desc item-sound-desc">
          ${visual}
          <div class="item-sound-copy">
            <div class="sound-name">${escapeHtml(name)}</div>
            <div class="sound-tag">${custom ? "已载入独立音频" : escapeHtml(desc)}</div>
          </div>
        </div>`
      : `<div class="sound-desc">
          <div class="sound-name item-audio-sound-name">${escapeHtml(name)}</div>
          <div class="sound-tag">${custom ? "已载入独立音频" : escapeHtml(desc)}</div>
        </div>`;
    return `<div class="sound-row item-audio-sound-row${itemClass}">
      ${description}
      <div class="sound-controls">
        <button class="btn btn-sm" data-sound-preview onclick="playSound('${id}')">试听</button>
        <button class="btn btn-sm btn-primary" onclick="triggerUploadAudio('fx_${id}')">上传</button>
        ${custom ? `<button class="btn btn-sm btn-danger" onclick="deleteFxTrack('fx_${id}','${id}');setTimeout(renderItemFxSoundList,100)">还原</button>` : ""}
      </div>
      ${renderFxChoices(id)}
    </div>`;
  };

  box.innerHTML = `
    <div class="audio-head">
      <b>公共道具事件</b>
      <span>抽取过程与统一防御提示</span>
    </div>
    ${common.map((x) => rowHtml(x.id, x.name, x.desc)).join("")}

    <div class="audio-head item-head">
      <b>28 种道具独立发动音效</b>
      <span>每个道具使用自己的音频槽，不再共享“攻击 / 强化 / 状态”等通用音效。</span>
    </div>
    <div class="item-sound-grid">
      ${ITEM_KEYS.map((k) => {
        const d = ITEM_DEFS[k];
        const visual = `<span class="item-audio-icon">${itemVisual(k, "item-audio-img")}</span>`;
        return rowHtml(`item_${k}`, d.name, "默认：该道具独立合成音", visual);
      }).join("")}
    </div>
  `;
  itemFxSoundSigCache.set(box, { sig: listSig, firstChild: box.firstChild });
}
