"""Frames from capture.mjs -> 30 fps H.264 footage in <out> and taps/marks in ../src/footage.json.
Real-time stretches (the card being made) are held per their timestamps."""
import json, os, shutil, subprocess, sys
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
meta = {}
for s in ["tour", "landscape", "clips", "wrapped", "trends"]:
    d = json.load(open(f"frames/{s}.json"))
    n = d["frames"]; rt = {i: t for i, t in (d["rt"] or [])}
    seq = []; remap = {}
    rts = sorted(rt)
    for i in range(n):
        remap[i] = len(seq)
        if i in rt:
            k = rts.index(i)
            nxt = rt[rts[k + 1]] if k + 1 < len(rts) else rt[i] + 200
            reps = max(1, round((nxt - rt[i]) / (1000 / 30)))
            seq += [i] * reps
        else:
            seq.append(i)
    tmp = f"seq/{s}"; shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
    for j, i in enumerate(seq):
        os.symlink(os.path.abspath(f"frames/{s}/{i:05d}.jpg"), f"{tmp}/{j:05d}.jpg")
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", "30", "-i", f"{tmp}/%05d.jpg",
                    "-c:v", "libx264", "-crf", "14", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                    f"{out}/{s}.mp4"], check=True)
    fix = lambda f: remap.get(f, len(seq) - 1)
    marks = {k: (fix(v) if isinstance(v, int) else [[fix(a), b] for a, b in v]) for k, v in d["marks"].items()}
    taps = [{**t, "frame": fix(t["frame"])} for t in d["taps"]]
    meta[s] = {"frames": len(seq), "taps": taps, "marks": marks}
json.dump(meta, open(os.path.join(os.path.dirname(__file__), "..", "src", "footage.json"), "w"), indent=1)
print({k: v["frames"] for k, v in meta.items()})
