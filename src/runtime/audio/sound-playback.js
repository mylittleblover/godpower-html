/* Animal Island warm acoustic procedural sound engine.
   All default UI, classroom, ceremony, and item sounds share click-free envelopes
   and classroom-safe warm filtering; user-uploaded buffers always take priority. */
const IslandSynth = (() => {
  let noiseBuf = null;
  let noiseCtx = null;

  function jitter(spread = 0.024) {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  function out() {
    return typeof getFxOutput === "function" ? getFxOutput() : masterGainNode;
  }

  function ensureNoiseBuffer() {
    if (!audioCtx) return null;
    if (noiseBuf && noiseCtx === audioCtx) return noiseBuf;
    const sampleRate = audioCtx.sampleRate || 44100;
    const length = Math.max(1024, Math.floor(sampleRate * 0.65));
    const buffer = audioCtx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06;
      data[i] = white * 0.65 + last * 1.4;
    }
    noiseBuf = buffer;
    noiseCtx = audioCtx;
    return buffer;
  }

  function shapeEnv(gainParam, start, peak, dur, attack = 0.004) {
    const safePeak = Math.max(0.0008, peak);
    const safeAttack = Math.min(Math.max(0.002, attack), dur * 0.35);
    gainParam.setValueAtTime(0.0001, start);
    gainParam.linearRampToValueAtTime(safePeak, start + safeAttack);
    gainParam.exponentialRampToValueAtTime(0.0005, start + Math.max(dur, safeAttack + 0.01));
  }

  function tone(
    freq,
    start,
    dur,
    {
      type = "sine",
      gain = 0.14,
      endFreq = null,
      attack = 0.004,
      filterFreq = 0,
      q = 0.8,
      detune = 0,
    } = {},
  ) {
    if (!audioCtx) return;
    const dest = out();
    if (!dest) return;
    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), start);
    if (detune) osc.detune.setValueAtTime(detune, start);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + dur);
    }
    shapeEnv(amp.gain, start, gain, dur, attack);
    if (filterFreq > 0 && typeof audioCtx.createBiquadFilter === "function") {
      const filt = audioCtx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(filterFreq, start);
      filt.Q.setValueAtTime(q, start);
      osc.connect(filt);
      filt.connect(amp);
    } else {
      osc.connect(amp);
    }
    amp.connect(dest);
    osc.start(start);
    osc.stop(start + dur + 0.03);
  }

  function marimba(freq, start, dur = 0.18, gain = 0.15, opts = {}) {
    const f = Math.max(80, freq) * (opts.humanize === false ? 1 : jitter(0.018));
    tone(f, start, dur, {
      type: "sine",
      gain,
      endFreq: opts.endFreq || null,
      attack: 0.003,
    });
    tone(f * 3.98, start, Math.min(0.045, dur * 0.35), {
      type: "triangle",
      gain: gain * 0.24,
      attack: 0.002,
      filterFreq: 4200,
    });
  }

  function bell(freq, start, dur = 0.32, gain = 0.12, ratio = 2.0) {
    const f = Math.max(120, freq);
    tone(f, start, dur, { type: "sine", gain, attack: 0.003 });
    tone(f * ratio, start, dur * 0.65, {
      type: "sine",
      gain: gain * 0.32,
      attack: 0.002,
    });
    tone(f * 3.01, start, dur * 0.35, {
      type: "sine",
      gain: gain * 0.14,
      attack: 0.002,
    });
  }

  function bubble(startFreq, endFreq, start, dur = 0.085, gain = 0.14) {
    const scale = jitter(0.025);
    tone(startFreq * scale, start, dur, {
      type: "sine",
      gain,
      endFreq: endFreq * scale,
      attack: 0.003,
    });
    tone(startFreq * 1.5 * scale, start + 0.005, dur * 0.55, {
      type: "triangle",
      gain: gain * 0.22,
      endFreq: endFreq * 1.45 * scale,
      attack: 0.002,
      filterFreq: 3600,
    });
  }

  function thump(startFreq, endFreq, start, dur = 0.14, gain = 0.18) {
    tone(startFreq, start, dur, {
      type: "sine",
      gain,
      endFreq,
      attack: 0.003,
    });
    tone(startFreq * 1.6, start, Math.min(0.045, dur * 0.4), {
      type: "triangle",
      gain: gain * 0.3,
      endFreq: endFreq * 1.2,
      attack: 0.002,
      filterFreq: 1400,
    });
  }

  function brass(freq, start, dur = 0.36, gain = 0.11) {
    tone(freq, start, dur, {
      type: "triangle",
      gain,
      attack: 0.018,
      filterFreq: 2100,
    });
    tone(freq * 2, start, dur * 0.85, {
      type: "sine",
      gain: gain * 0.42,
      attack: 0.022,
    });
  }

  function noise(
    start,
    dur = 0.12,
    gain = 0.08,
    {
      filterType = "bandpass",
      freq = 1600,
      endFreq = null,
      q = 1.2,
      attack = 0.004,
    } = {},
  ) {
    if (!audioCtx) return;
    const dest = out();
    const buf = ensureNoiseBuffer();
    if (!dest || !buf) return;
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filt = audioCtx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(Math.max(80, freq), start);
    if (endFreq && endFreq > 0) {
      filt.frequency.exponentialRampToValueAtTime(
        Math.max(80, endFreq),
        start + dur,
      );
    }
    filt.Q.setValueAtTime(q, start);
    const amp = audioCtx.createGain();
    shapeEnv(amp.gain, start, gain, dur, attack);
    src.connect(filt);
    filt.connect(amp);
    amp.connect(dest);
    src.start(start);
    src.stop(start + dur + 0.03);
  }

  function chord(notes, start, step = 0.055, dur = 0.32, gain = 0.12, kind = "marimba") {
    notes.forEach((freq, idx) => {
      const t = start + idx * step;
      if (kind === "bell") bell(freq, t, dur, gain);
      else if (kind === "brass") brass(freq, t, dur, gain);
      else marimba(freq, t, dur, gain, { humanize: false });
    });
  }

  return Object.freeze({
    jitter,
    tone,
    marimba,
    bell,
    bubble,
    thump,
    brass,
    noise,
    chord,
  });
})();
globalThis.IslandSynth = IslandSynth;

function playIslandButtonSynth(slotId) {
  const now = audioCtx.currentTime + 0.002;
  const volScale =
    typeof ClassroomFeedback !== "undefined"
      ? Math.max(0.15, ClassroomFeedback.getOptions().clickVolume)
      : 1;
  const g = (base) => base * volScale;
  const key = slotId.startsWith("ui_button_") ? slotId.slice(10) : "click";

  switch (key) {
    case "nav":
      IslandSynth.marimba(587.33, now, 0.09, g(0.12));
      IslandSynth.marimba(783.99, now + 0.032, 0.11, g(0.1));
      break;
    case "open":
      IslandSynth.bubble(420, 740, now, 0.09, g(0.13));
      IslandSynth.bell(1046.5, now + 0.03, 0.12, g(0.06));
      break;
    case "close":
      IslandSynth.bubble(640, 380, now, 0.085, g(0.12));
      break;
    case "expand":
      IslandSynth.noise(now, 0.055, g(0.04), {
        filterType: "bandpass",
        freq: 2200,
        endFreq: 3400,
        q: 1.5,
      });
      IslandSynth.marimba(523.25, now + 0.01, 0.08, g(0.09));
      break;
    case "answer":
      IslandSynth.marimba(698.46, now, 0.085, g(0.13));
      break;
    case "allin":
      IslandSynth.marimba(587.33, now, 0.11, g(0.12));
      IslandSynth.bell(880, now + 0.04, 0.18, g(0.11));
      break;
    case "start":
      IslandSynth.chord([523.25, 659.25, 783.99], now, 0.04, 0.18, g(0.11), "marimba");
      break;
    case "judge":
      IslandSynth.thump(210, 120, now, 0.09, g(0.14));
      IslandSynth.bell(880, now + 0.035, 0.2, g(0.1));
      break;
    case "next":
      IslandSynth.marimba(659.25, now, 0.09, g(0.12));
      IslandSynth.marimba(880, now + 0.045, 0.12, g(0.12));
      break;
    case "undo":
      IslandSynth.bubble(760, 440, now, 0.1, g(0.12));
      IslandSynth.marimba(493.88, now + 0.04, 0.1, g(0.09));
      break;
    case "draw":
      IslandSynth.bubble(380, 680, now, 0.075, g(0.12));
      IslandSynth.bell(1174.66, now + 0.045, 0.16, g(0.09));
      break;
    case "use":
      IslandSynth.thump(240, 140, now, 0.07, g(0.12));
      IslandSynth.bubble(520, 920, now + 0.025, 0.09, g(0.12));
      break;
    case "pick_start":
      IslandSynth.thump(260, 150, now, 0.06, g(0.13));
      IslandSynth.marimba(620, now + 0.03, 0.07, g(0.11));
      break;
    case "pick_stop":
      IslandSynth.marimba(740, now, 0.07, g(0.12));
      IslandSynth.thump(190, 110, now + 0.025, 0.08, g(0.12));
      break;
    case "positive":
      IslandSynth.bell(880, now, 0.12, g(0.11));
      IslandSynth.bell(1174.66, now + 0.045, 0.16, g(0.11));
      break;
    case "negative":
      IslandSynth.marimba(440, now, 0.1, g(0.12));
      IslandSynth.marimba(349.23, now + 0.05, 0.13, g(0.11));
      break;
    case "confirm":
      IslandSynth.marimba(523.25, now, 0.1, g(0.12));
      IslandSynth.bell(783.99, now + 0.05, 0.18, g(0.11));
      break;
    case "cancel":
      IslandSynth.marimba(466.16, now, 0.08, g(0.11));
      IslandSynth.marimba(392.0, now + 0.04, 0.1, g(0.09));
      break;
    case "upload":
      IslandSynth.bubble(440, 820, now, 0.09, g(0.11));
      break;
    case "export":
      IslandSynth.marimba(587.33, now, 0.09, g(0.11));
      IslandSynth.bell(1046.5, now + 0.05, 0.16, g(0.09));
      break;
    case "danger":
      IslandSynth.thump(180, 115, now, 0.12, g(0.14));
      IslandSynth.marimba(293.66, now + 0.03, 0.14, g(0.1));
      break;
    case "settings":
      IslandSynth.marimba(622.25, now, 0.075, g(0.11));
      break;
    default:
      IslandSynth.bubble(520, 680, now, 0.06, g(0.11));
      break;
  }
}

function playChiptuneSynth(slotId) {
  if (!audioCtx) return;
  try {
    if (ActionSounds.isClick(slotId)) {
      playIslandButtonSynth(slotId);
      return;
    }
    const now = audioCtx.currentTime + 0.003;
    switch (slotId) {
      case "score_add":
      case "fullscreen_score_add":
        IslandSynth.bell(987.77, now, 0.22, 0.14, 2.0);
        IslandSynth.bell(1318.51, now + 0.07, 0.34, 0.16, 2.0);
        IslandSynth.marimba(659.25, now, 0.18, 0.1, { humanize: false });
        break;
      case "score_sub":
      case "fullscreen_score_sub":
        IslandSynth.marimba(392.0, now, 0.14, 0.15, { humanize: false });
        IslandSynth.marimba(293.66, now + 0.075, 0.22, 0.16, { humanize: false });
        IslandSynth.thump(165, 95, now + 0.06, 0.16, 0.13);
        break;
      case "big_win":
      case "settlement_fanfare":
        IslandSynth.chord([523.25, 659.25, 783.99, 1046.5], now, 0.075, 0.36, 0.14, "marimba");
        IslandSynth.chord([523.25, 659.25, 783.99], now + 0.28, 0.02, 0.55, 0.1, "brass");
        IslandSynth.bell(1046.5, now + 0.3, 0.55, 0.15, 2.0);
        IslandSynth.bell(1318.51, now + 0.38, 0.52, 0.13, 2.0);
        IslandSynth.bell(1567.98, now + 0.46, 0.62, 0.14, 2.0);
        break;
      case "honor_reveal":
        IslandSynth.noise(now, 0.07, 0.05, {
          filterType: "bandpass",
          freq: 2400,
          endFreq: 4200,
          q: 1.4,
        });
        IslandSynth.chord([587.33, 739.99, 880.0, 1174.66], now + 0.03, 0.055, 0.4, 0.12, "bell");
        break;
      case "rewind":
        IslandSynth.noise(now, 0.24, 0.05, {
          filterType: "bandpass",
          freq: 1200,
          endFreq: 2800,
          q: 2.0,
        });
        IslandSynth.chord([987.77, 783.99, 659.25, 523.25], now, 0.045, 0.22, 0.11, "bell");
        break;
      case "pk_correct":
        IslandSynth.marimba(587.33, now, 0.18, 0.14, { humanize: false });
        IslandSynth.bell(880.0, now + 0.075, 0.28, 0.15, 2.0);
        IslandSynth.bell(1174.66, now + 0.14, 0.32, 0.12, 2.0);
        break;
      case "allin_win":
        IslandSynth.chord([523.25, 659.25, 783.99, 1046.5, 1318.51], now, 0.065, 0.35, 0.13, "bell");
        IslandSynth.brass(523.25, now + 0.26, 0.5, 0.11);
        IslandSynth.brass(783.99, now + 0.28, 0.5, 0.11);
        IslandSynth.bell(1567.98, now + 0.36, 0.55, 0.15, 2.0);
        break;
      case "allin_lose":
        IslandSynth.brass(392.0, now, 0.17, 0.13);
        IslandSynth.brass(369.99, now + 0.15, 0.17, 0.13);
        IslandSynth.brass(349.23, now + 0.3, 0.2, 0.13);
        IslandSynth.tone(329.63, now + 0.47, 0.38, {
          type: "triangle",
          gain: 0.14,
          endFreq: 246.94,
          attack: 0.015,
          filterFreq: 1350,
        });
        break;
      case "roll_tick":
      case "roll_loop":
        IslandSynth.marimba(720 * IslandSynth.jitter(0.06), now, 0.045, 0.09);
        IslandSynth.noise(now, 0.018, 0.03, {
          filterType: "highpass",
          freq: 2600,
          q: 0.8,
        });
        break;
      case "roll_win":
      case "fullscreen_pick":
        IslandSynth.bubble(440, 880, now, 0.09, 0.14);
        IslandSynth.chord([659.25, 783.99, 1046.5, 1318.51], now + 0.05, 0.06, 0.38, 0.13, "bell");
        break;
      case "countdown_tick":
        IslandSynth.marimba(880, now, 0.06, 0.1, { humanize: false });
        break;
      case "countdown_done":
        IslandSynth.bell(783.99, now, 0.45, 0.15, 2.0);
        IslandSynth.bell(1046.5, now + 0.14, 0.55, 0.16, 2.0);
        IslandSynth.bell(1318.51, now + 0.28, 0.65, 0.15, 2.0);
        break;
      default:
        IslandSynth.bubble(520, 720, now, 0.075, 0.11);
        break;
    }
  } catch (_) {}
}

async function playSound(slotId) {
  if (
    ActionSounds.isClick(slotId) &&
    typeof ClassroomFeedback !== "undefined" &&
    !ClassroomFeedback.allowClickSound()
  )
    return;
  if (
    typeof playPerItemSoundHook === "function" &&
    (await playPerItemSoundHook(slotId))
  )
    return;
  if (
    typeof playItemSoundBindingHook === "function" &&
    (await playItemSoundBindingHook(slotId))
  )
    return;

  try {
    await getAudioContext();
    if (!fxSoundsLoaded) await loadFxSounds();
    const selectedFx =
      selectFxBuffer(slotId) ||
      (ActionSounds.isClick(slotId) && slotId !== "ui_click"
        ? selectFxBuffer("ui_click")
        : null);
    if (selectedFx) {
      const source = audioCtx.createBufferSource();
      source.buffer = selectedFx;
      if (
        ActionSounds.isClick(slotId) &&
        typeof ClassroomFeedback !== "undefined"
      ) {
        const gain = audioCtx.createGain();
        gain.gain.value = ClassroomFeedback.getOptions().clickVolume;
        source.connect(gain);
        gain.connect(getFxOutput());
        ClassroomFeedback.ownClickVoice(source, gain);
      } else source.connect(getFxOutput());
      source.start(0);
    } else {
      playChiptuneSynth(
        {
          fullscreen_pick: "roll_win",
          fullscreen_score_add: "score_add",
          fullscreen_score_sub: "score_sub",
        }[slotId] || (slotId === "roll_loop" ? "roll_tick" : slotId),
      );
    }
  } catch (_) {}
}
