#!/usr/bin/env python
"""Batch-make variants of YOUR OWN video and splice in newly generated clips.

Usage:
  python make_variants.py <main_video> --clips <clip_dir> --out <out_dir> [--count 10]
        [--modes head,tail,middle,both] [--seed 1] [--no-fx] [--thumbs]
"""
import argparse, csv, json, random, re, subprocess, sys
from pathlib import Path

W, H, FPS = 1080, 1920, 30
EXTS = {".mp4", ".mov", ".mkv", ".m4v", ".webm"}


def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")


def probe(path):
    r = run(["ffprobe", "-v", "error", "-show_entries", "format=duration:stream=codec_type",
             "-of", "json", str(path)])
    j = json.loads(r.stdout or "{}")
    dur = float(j.get("format", {}).get("duration", 0) or 0)
    has_a = any(s.get("codec_type") == "audio" for s in j.get("streams", []))
    return dur, has_a


def scene_cuts(path, thr=0.3):
    r = run(["ffmpeg", "-hide_banner", "-i", str(path), "-vf",
             f"select='gt(scene,{thr})',showinfo", "-an", "-f", "null", "-"])
    return [float(x) for x in re.findall(r"pts_time:([\d.]+)", r.stderr)]


FIT = (f"scale={W}:{H}:force_original_aspect_ratio=decrease,"
       f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps={FPS}")


def vseg(i, s, e, n, fx=None):
    f = f"[{i}:v]trim=start={s:.3f}:end={e:.3f},setpts=PTS-STARTPTS,{FIT}"
    if fx:
        z = fx["zoom"]
        if z > 1.0:
            f += f",scale=trunc(iw*{z}/2)*2:trunc(ih*{z}/2)*2,crop={W}:{H}"
        f += f",eq=brightness={fx['bright']}:contrast={fx['contrast']}:saturation={fx['sat']}"
    return f + f",format=yuv420p[v{n}]"


def aseg(i, s, e, n, has_a, vol=1.0):
    if has_a:
        f = (f"[{i}:a]atrim=start={s:.3f}:end={e:.3f},asetpts=PTS-STARTPTS,"
             f"aresample=44100,aformat=sample_fmts=fltp:channel_layouts=stereo")
        if vol != 1.0:
            f += f",volume={vol}"
        return f + f"[a{n}]"
    return f"anullsrc=r=44100:cl=stereo,atrim=duration={e - s:.3f},asetpts=PTS-STARTPTS[a{n}]"


def build(main, mdur, mhas_a, clips, mode, cut, fx, vol, trim_head, trim_tail):
    """clips: list of (path, dur, has_a). Returns (inputs, filter_complex, n_segments, desc)."""
    inputs = [main]
    segs = []  # (input_idx, start, end, is_main, has_a)
    ms, me = trim_head, mdur - trim_tail
    k = 0

    def add_clip(c):
        nonlocal k
        inputs.append(c[0]); k += 1
        segs.append((k, 0.0, c[1], False, c[2]))

    if mode in ("head", "both"):
        add_clip(clips[0])
    if mode == "middle":
        segs.append((0, ms, cut, True, mhas_a))
        add_clip(clips[0])
        segs.append((0, cut, me, True, mhas_a))
    else:
        segs.append((0, ms, me, True, mhas_a))
    if mode == "tail":
        add_clip(clips[0])
    if mode == "both":
        add_clip(clips[1] if len(clips) > 1 else clips[0])

    parts, labels = [], ""
    for n, (i, s, e, is_main, ha) in enumerate(segs):
        parts.append(vseg(i, s, e, n, fx if is_main else None))
        parts.append(aseg(i, s, e, n, ha, vol if is_main else 1.0))
        labels += f"[v{n}][a{n}]"
    parts.append(f"{labels}concat=n={len(segs)}:v=1:a=1[v][a]")
    return inputs, ";".join(parts), len(segs)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--clips", required=True, help="folder of new generated clips")
    ap.add_argument("--out", required=True)
    ap.add_argument("--count", type=int, default=10)
    ap.add_argument("--modes", default="head,tail,middle,both")
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--no-fx", action="store_true", help="only splice clips, no zoom/color tweak")
    ap.add_argument("--thumbs", action="store_true", help="also export a cover jpg per variant")
    a = ap.parse_args()

    src = Path(a.video)
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    pool = [p for p in sorted(Path(a.clips).iterdir()) if p.suffix.lower() in EXTS]
    if not pool:
        sys.exit("No clips found in --clips folder")
    clip_info = {p: probe(p) for p in pool}
    mdur, mha = probe(src)
    cuts = [c for c in scene_cuts(src) if 0.2 * mdur < c < 0.8 * mdur]
    modes = [m for m in a.modes.split(",") if m]
    rng = random.Random(a.seed)

    rows, seen = [], set()
    for idx in range(1, a.count + 1):
        for _ in range(50):
            mode = modes[(idx - 1) % len(modes)]
            chosen = rng.sample(pool, min(2, len(pool)))
            cut = rng.choice(cuts) if cuts else rng.uniform(0.3, 0.7) * mdur
            fx = None if a.no_fx else {
                "zoom": rng.choice([1.0, 1.03, 1.05, 1.08]),
                "bright": round(rng.uniform(-0.03, 0.03), 3),
                "contrast": round(rng.uniform(0.97, 1.05), 3),
                "sat": round(rng.uniform(0.95, 1.08), 3)}
            vol = 1.0 if a.no_fx else round(rng.uniform(0.95, 1.05), 2)
            th = 0.0 if a.no_fx else round(rng.choice([0, 0.2, 0.4]), 2)
            tt = 0.0 if a.no_fx else round(rng.choice([0, 0.2, 0.4]), 2)
            key = (mode, tuple(c.name for c in chosen), round(cut, 1), json.dumps(fx), th, tt)
            if key not in seen:
                seen.add(key); break
        inputs, fc, nseg = build(str(src), mdur, mha, [(str(c), *clip_info[c]) for c in chosen],
                                 mode, cut, fx, vol, th, tt)
        name = f"{src.stem}_v{idx:02d}_{mode}.mp4"
        cmd = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
        for p in inputs:
            cmd += ["-i", p]
        cmd += ["-filter_complex", fc, "-map", "[v]", "-map", "[a]",
                "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "128k", "-map_metadata", "-1",
                "-movflags", "+faststart", str(out / name)]
        r = run(cmd)
        ok = r.returncode == 0
        print(("OK   " if ok else "FAIL ") + name + ("" if ok else "\n" + r.stderr[-400:]))
        if ok and a.thumbs:
            run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "1", "-i", str(out / name),
                 "-frames:v", "1", "-vf", "scale=360:-1", str(out / (Path(name).stem + ".jpg"))])
        rows.append({"file": name, "ok": ok, "mode": mode,
                     "clips": "|".join(c.name for c in chosen[:2 if mode == "both" else 1]),
                     "insert_at": round(cut, 2) if mode == "middle" else "",
                     "zoom": fx["zoom"] if fx else "", "bright": fx["bright"] if fx else "",
                     "contrast": fx["contrast"] if fx else "", "sat": fx["sat"] if fx else "",
                     "trim_head": th, "trim_tail": tt, "audio_vol": vol})
    with open(out / "manifest.csv", "w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        w.writeheader(); w.writerows(rows)
    print(f"Done. {sum(r['ok'] for r in rows)}/{len(rows)} variants -> {out}")


if __name__ == "__main__":
    main()
