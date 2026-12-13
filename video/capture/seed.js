(async () => {
  const wav = (seed) => {
    const rate = 16000, n = rate * 6, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    s(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); s(8, "WAVE"); s(12, "fmt "); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, "data"); v.setUint32(40, n * 2, true);
    let r = seed * 9301 + 49297;
    for (let i = 0; i < n; i++) {
      const t = i / rate, ph = (t + seed * 0.3) % 3.2;
      const env = ph < 1.3 ? Math.sin((Math.PI * ph) / 1.3) ** 2 : 0.03;
      r = (r * 9301 + 49297) % 233280;
      const x = env * (0.55 * Math.sin(2 * Math.PI * 95 * t) * (1 + 0.6 * Math.sin(2 * Math.PI * 31 * t)) + 0.35 * (r / 233280 - 0.5));
      v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 30000, true);
    }
    return new Uint8Array(buf);
  };
  const db = await new Promise((res, rej) => { const q = indexedDB.open("audiochi-sleep"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const all = (store) => new Promise((res) => { const q = db.transaction(store).objectStore(store).getAll(); q.onsuccess = () => res(q.result); });
  const want = ["ses_t44", "ses_t43"];
  const events = (await all("events")).filter((e) => want.includes(e.sessionId) && e.cls === "snore")
    .sort((a, b) => a.start - b.start);
  const pick = want.flatMap((sid) => events.filter((e) => e.sessionId === sid).filter((e, i) => i % 9 === 4 || i === 0).slice(0, 12));
  const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle("sleep-clips", { create: true });
  const clips = [];
  for (const [i, e] of pick.entries()) {
    const id = `clp_seed_${i}`;
    const bytes = wav(i + 1);
    const w = await (await dir.getFileHandle(id + ".wav", { create: true })).createWritable();
    await w.write(bytes); await w.close();
    clips.push({ id, sessionId: e.sessionId, eventId: e.id, start: e.start - 2000, durationSec: 6, bytes: bytes.length,
      format: "wav", backend: "opfs", starred: false, expiresAt: Date.now() + 30 * 864e5, cls: "snore", score: 1, slot: "class" });
    e.clipId = id;
  }
  const tx = db.transaction(["clips", "events"], "readwrite");
  clips.forEach((c) => tx.objectStore("clips").put(c));
  pick.forEach((e) => tx.objectStore("events").put(e));
  await new Promise((res) => (tx.oncomplete = res));
  db.close();
  return clips.length;
})()
