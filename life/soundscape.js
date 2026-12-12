(() => {
  "use strict";

  const button = document.querySelector("[data-sound]");
  if (!button) return;
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) {
    button.hidden = true;
    return;
  }

  // Eight slow bars. Each pair is a beat offset and a MIDI pitch.
  const score = [
    [[0, 50], [.32, 57], [.63, 66], [1.75, 76], [2.15, 74], [3.25, 69]],
    [[0, 49], [.42, 57], [1, 64], [2.4, 71], [3, 69]],
    [[0, 47], [.4, 54], [.9, 62], [1.72, 66], [2.1, 69], [3.4, 76]],
    [[0, 43], [.5, 50], [.96, 59], [1.8, 74], [2.86, 66]],
    [[0, 42], [.5, 57], [1, 62], [1.72, 69], [2.13, 76], [3.18, 78]],
    [[0, 45], [.6, 52], [1.3, 59], [2.4, 76], [3, 69]],
    [[0, 43], [.35, 50], [.85, 59], [1.85, 71], [2.55, 69], [3.2, 66]],
    [[0, 50], [.5, 57], [1.15, 64], [1.8, 74]],
  ];
  let context, output, schedule, clock, sleep;
  let enabled = false;

  function createScene(ctx) {
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    output = master.gain;

    function noise(seconds, decay = 0) {
      const buffer = ctx.createBuffer(2, Math.round(ctx.sampleRate * seconds), ctx.sampleRate);
      for (let side = 0; side < 2; side++) {
        const samples = buffer.getChannelData(side);
        for (let i = 0; i < samples.length; i++) {
          samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** decay;
        }
      }
      return buffer;
    }

    // The two shores swell independently, without restarting the sound between scenes.
    const water = ctx.createBufferSource();
    water.buffer = noise(6);
    water.loop = true;
    const lowCut = ctx.createBiquadFilter();
    lowCut.type = "highpass";
    lowCut.frequency.value = 145;
    water.connect(lowCut);
    for (const [rate, cutoff, level, pan] of [[.106, 630, .035, -.56], [.173, 1520, .017, .58]]) {
      const wash = ctx.createGain();
      const tone = ctx.createBiquadFilter();
      const swell = ctx.createOscillator();
      const depth = ctx.createGain();
      const position = ctx.createStereoPanner();
      tone.frequency.value = cutoff;
      wash.gain.value = level;
      position.pan.value = pan;
      swell.frequency.value = rate;
      depth.gain.value = level * .77;
      swell.connect(depth).connect(wash.gain);
      lowCut.connect(tone).connect(wash).connect(position).connect(master);
      swell.start();
    }
    water.start();

    const keys = ctx.createGain();
    const room = ctx.createConvolver();
    const tail = ctx.createGain();
    room.buffer = noise(3.9, 3);
    tail.gain.value = .46;
    keys.connect(master);
    keys.connect(room).connect(tail).connect(master);

    // Slightly detuned strings and faster damping of the upper partials.
    function note(time, midi) {
      const frequency = 440 * 2 ** ((midi - 69) / 12);
      const level = (.86 + Math.random() * .14) * (midi < 60 ? .08 : .064);
      for (const [ratio, amplitude, decay] of [[1, .72, 7], [1.0018, .28, 5], [2.002, .36, 3], [3.01, .12, 1.3], [4.02, .04, .7]]) {
        const string = ctx.createOscillator();
        const env = ctx.createGain();
        string.frequency.value = frequency * ratio;
        env.gain.setValueAtTime(0, time);
        env.gain.linearRampToValueAtTime(level * amplitude, time + .024);
        env.gain.exponentialRampToValueAtTime(.00001, time + decay);
        string.connect(env).connect(keys);
        string.start(time);
        string.stop(time + decay);
      }
    }

    let bar = 0, index = 0, start = ctx.currentTime + .06;
    const beat = 1.43;
    schedule = () => {
      while (start + score[bar][index][0] * beat < ctx.currentTime + .65) {
        const [offset, midi] = score[bar][index++];
        const time = start + offset * beat;
        if (time >= ctx.currentTime - .05) note(Math.max(time, ctx.currentTime), midi);
        if (index === score[bar].length) {
          index = 0;
          bar = (bar + 1) % score.length;
          start += beat * 4;
        }
      }
    };
  }

  function show(on) {
    enabled = on;
    button.setAttribute("aria-pressed", String(on));
    button.setAttribute("aria-label", on ? "关闭声音" : "开启声音");
    const state = button.querySelector("[data-sound-state]");
    if (state) state.textContent = on ? "开" : "关";
  }

  function update() {
    clearInterval(clock);
    clearTimeout(sleep);
    if (!context) return;
    const audible = enabled && !document.hidden;
    output.cancelScheduledValues(context.currentTime);
    output.setTargetAtTime(audible ? 1 : 0, context.currentTime, audible ? .25 : .03);
    if (audible) {
      context.resume().catch(() => {
        if (enabled && !document.hidden) {
          show(false);
          update();
        }
      });
      schedule();
      clock = setInterval(schedule, 250);
    } else if (document.hidden) {
      context.suspend();
    } else {
      sleep = setTimeout(() => context.suspend(), 260);
    }
  }

  show(false);
  button.addEventListener("click", () => {
    if (!context) {
      try {
        context = new Audio();
        createScene(context);
      } catch {
        context?.close();
        context = null;
        button.hidden = true;
        return;
      }
    }
    show(!enabled);
    update();
  });
  document.addEventListener("visibilitychange", update);
})();
