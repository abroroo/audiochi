/** Minimal AudioContext / AudioWorkletNode / captureSource fakes for capture tests. */

export function makeFakeAudio({ sampleRate = 48000, failAddModule = false } = {}) {
  const made = { contexts: [], nodes: [] };
  const fakeNode = () => ({ connect: jest.fn(), disconnect: jest.fn() });

  class AudioContextImpl {
    constructor(opts) {
      this.opts = opts;
      this.sampleRate = sampleRate;
      this.state = "suspended";
      this.destination = {};
      this.onstatechange = null;
      this.audioWorklet = {
        addModule: jest.fn(async () => {
          if (failAddModule) throw new Error("no worklet");
        }),
      };
      made.contexts.push(this);
    }
    createMediaStreamSource() {
      return fakeNode();
    }
    createGain() {
      return { ...fakeNode(), gain: { value: 1 } };
    }
    async resume() {
      this.setState("running");
    }
    async close() {
      this.state = "closed";
    }
    setState(s) {
      this.state = s;
      this.onstatechange?.();
    }
  }

  class AudioWorkletNodeImpl {
    constructor(ctx, name, opts) {
      Object.assign(this, fakeNode());
      this.name = name;
      this.opts = opts;
      this.port = { postMessage: jest.fn(), onmessage: null };
      made.nodes.push(this);
    }
  }
  return { AudioContextImpl, AudioWorkletNodeImpl, made };
}

export function makeFakeSource({ failOpen = 0 } = {}) {
  const track = new Set();
  const device = new Set();
  let fails = failOpen;
  return {
    opens: 0,
    closes: 0,
    async open() {
      this.opens++;
      if (fails-- > 0) throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
      return { stream: { id: this.opens } };
    },
    close() {
      this.closes++;
    },
    onTrackEvent: (fn) => (track.add(fn), () => track.delete(fn)),
    onDeviceChange: (fn) => (device.add(fn), () => device.delete(fn)),
    fireTrack: (e) => track.forEach((fn) => fn(e)),
    fireDevice: () => device.forEach((fn) => fn()),
  };
}
