// Test doubles for browser objects: mic track/stream, AudioContext, wake lock, document.

export class FakeTrack extends EventTarget {
  readyState = "live";
  muted = false;
  stop() {
    this.readyState = "ended";
  }
  /** Simulate the browser ending the track (e.g. mic taken by a call). */
  end() {
    this.readyState = "ended";
    this.dispatchEvent(new Event("ended"));
  }
  setMuted(muted) {
    this.muted = muted;
    this.dispatchEvent(new Event(muted ? "mute" : "unmute"));
  }
}

export function fakeStream() {
  const track = new FakeTrack();
  return { track, getAudioTracks: () => [track], getTracks: () => [track] };
}

export class FakeContext extends EventTarget {
  state = "suspended";
  sampleRate = 48000;
  resumeWorks = true;
  async resume() {
    if (this.resumeWorks) this.setState("running");
  }
  async close() {
    this.setState("closed");
  }
  setState(state) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

export class FakeDoc extends EventTarget {
  visibilityState = "visible";
  setVisibility(state) {
    this.visibilityState = state;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

/** @returns {{ request: () => Promise<any>, sentinels: any[], refuse: boolean }} */
export function fakeWakeLock() {
  const api = {
    sentinels: [],
    refuse: false,
    request: async () => {
      if (api.refuse) throw Object.assign(new Error("denied"), { name: "NotAllowedError" });
      const s = new EventTarget();
      s.released = false;
      s.release = async () => {
        if (s.released) return;
        s.released = true;
        s.dispatchEvent(new Event("release"));
      };
      api.sentinels.push(s);
      return s;
    },
  };
  return api;
}

/** Full platform double for the controller. */
export function fakePlatform() {
  const streams = [];
  const contexts = [];
  const links = [];
  const wake = fakeWakeLock();
  const platform = {
    openMic: async () => {
      const s = fakeStream();
      streams.push(s);
      return s;
    },
    createContext: () => {
      const c = new FakeContext();
      contexts.push(c);
      return c;
    },
    connectWorklet: async (ctx, stream, onMsg) => {
      const link = { onMsg, disconnected: false, disconnect: () => (link.disconnected = true) };
      links.push(link);
      return link;
    },
    requestWakeLock: wake.request,
    getBattery: async () => Object.assign(new EventTarget(), { level: 0.8, charging: true }),
    doc: new FakeDoc(),
    win: new EventTarget(),
    mediaDevices: new EventTarget(),
    ua: "jest",
    hacks: {},
  };
  return { platform, streams, contexts, links, wake };
}

/** Lets pending promise callbacks run. */
export const flush = () => new Promise((r) => setTimeout(r, 0));
