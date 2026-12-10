/**
 * AudioWorklet "sleep-capture": downmix to mono, resample device rate -> model rate (streaming,
 * stateful), and post fixed blocks of PCM with their level, a sequence number and the audio time.
 * Block buffers are transferred to the main thread and come back through the port to be reused.
 */

/*__RESAMPLER__*/

class SleepCapture extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o = (options && options.processorOptions) || {};
    this.deviceRate = o.deviceRate || sampleRate;
    this.modelRate = o.modelRate || 16000;
    this.blockSamples = o.blockSamples || 1600;
    this.resampler =
      this.deviceRate === this.modelRate
        ? null
        : new StreamingResampler(this.deviceRate, this.modelRate);
    this.free = [];
    this.block = this.take();
    this.filled = 0;
    this.seq = 0;
    this.sumSq = 0;
    this.peak = 0;
    this.mono = new Float32Array(128);
    this.stopped = false;
    this.port.onmessage = (e) => this.onMessage(e.data);
  }

  onMessage(d) {
    if (!d) return;
    if (d.type === "return" && d.buffer && d.buffer.byteLength === this.blockSamples * 4) {
      if (this.free.length < 16) this.free.push(new Float32Array(d.buffer));
    } else if (d.type === "stop") {
      this.stopped = true;
    }
  }

  take() {
    return this.free.pop() || new Float32Array(this.blockSamples);
  }

  append(samples) {
    for (let i = 0; i < samples.length; i++) {
      const v = samples[i];
      this.block[this.filled++] = v;
      this.sumSq += v * v;
      const a = v < 0 ? -v : v;
      if (a > this.peak) this.peak = a;
      if (this.filled === this.blockSamples) this.post();
    }
  }

  post() {
    const pcm = this.block;
    const rms = Math.sqrt(this.sumSq / this.blockSamples);
    const msg = { type: "block", pcm, rms, peak: this.peak, seq: this.seq++, t: currentTime };
    this.port.postMessage(msg, [pcm.buffer]);
    this.block = this.take();
    this.filled = 0;
    this.sumSq = 0;
    this.peak = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || input.length === 0 || !input[0]) return !this.stopped;
    const n = input[0].length;
    if (this.mono.length !== n) this.mono = new Float32Array(n);
    const mono = this.mono;
    const channels = input.length;
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let c = 0; c < channels; c++) s += input[c][i];
      mono[i] = s / channels;
    }
    this.append(this.resampler ? this.resampler.push(mono) : mono);
    return !this.stopped;
  }
}

registerProcessor("sleep-capture", SleepCapture);
