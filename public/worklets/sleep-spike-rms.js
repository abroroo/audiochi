// Sleep spike worklet: posts RMS and peak of the mic signal about twice a second.
// Kept tiny on purpose; the real capture worklet comes in M1.
class SleepSpikeRms extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = Math.round(sampleRate / 2);
    this.sumSq = 0;
    this.peak = 0;
    this.n = 0;
  }

  process(inputs, outputs) {
    const channel = inputs[0] && inputs[0][0];
    if (channel) {
      for (let i = 0; i < channel.length; i++) {
        const v = channel[i];
        this.sumSq += v * v;
        const a = v < 0 ? -v : v;
        if (a > this.peak) this.peak = a;
      }
      this.n += channel.length;
      if (this.n >= this.block) {
        this.port.postMessage({ rms: Math.sqrt(this.sumSq / this.n), peak: this.peak, n: this.n });
        this.sumSq = 0;
        this.peak = 0;
        this.n = 0;
      }
    }
    const out = outputs[0] && outputs[0][0];
    if (out) out.fill(0);
    return true;
  }
}

registerProcessor("sleep-spike-rms", SleepSpikeRms);
