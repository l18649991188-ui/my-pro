#!/usr/bin/env python3
"""
Qianchuan Video Compliance Inspection & One-Click Repair Tool (FFmpeg + Python).

Subcommands:
  inspect  Probe metadata, detect scene cuts, generate 1-fps timestamped contact sheet,
           and extract audio for compliance review.
  fix      Apply a JSON repair plan and/or CLI options (trim start, cut violating ranges,
           blur prohibited text boxes, adjust playback speed, clean audio / replace audio,
           burn ASS subtitles, and export standardized 1080x1920 30fps H.264 MP4).
"""

import argparse
import json
import math
import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


def run_cmd(cmd: List[str], capture: bool = True) -> subprocess.CompletedProcess:
    proc = subprocess.run(
        cmd,
        capture_output=capture,
        text=True,
        encoding="utf-8",
        errors="ignore",
    )
    if proc.returncode != 0:
        err = proc.stderr if capture else ""
        raise RuntimeError(f"Command failed ({proc.returncode}): {' '.join(cmd)}\n{err[-1500:]}")
    return proc


def probe_video(video_path: Path) -> Dict[str, Any]:
    cmd = [
        "ffprobe",
        "-v", "error",
        "-show_format",
        "-show_streams",
        "-of", "json",
        str(video_path),
    ]
    proc = run_cmd(cmd)
    data = json.loads(proc.stdout)
    fmt = data.get("format", {})
    streams = data.get("streams", [])
    v_stream = next((s for s in streams if s.get("codec_type") == "video"), {})
    a_stream = next((s for s in streams if s.get("codec_type") == "audio"), None)

    duration = float(fmt.get("duration") or v_stream.get("duration") or 0.0)
    return {
        "file": str(video_path),
        "duration": round(duration, 3),
        "size_bytes": int(fmt.get("size", 0)),
        "width": int(v_stream.get("width", 0)),
        "height": int(v_stream.get("height", 0)),
        "fps": v_stream.get("r_frame_rate", "30/1"),
        "video_codec": v_stream.get("codec_name", ""),
        "video_bitrate": int(v_stream.get("bit_rate", 0) or 0),
        "has_audio": a_stream is not None,
        "audio_codec": a_stream.get("codec_name", "") if a_stream else "",
        "audio_bitrate": int(a_stream.get("bit_rate", 0) or 0) if a_stream else 0,
    }


def detect_scene_cuts(video_path: Path, threshold: float = 0.25) -> List[float]:
    cmd = [
        "ffmpeg",
        "-i", str(video_path),
        "-vf", f"select=gt(scene\\,{threshold}),showinfo",
        "-f", "null",
        "-",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="ignore")
    cuts: List[float] = []
    for line in proc.stderr.splitlines():
        m = re.search(r"pts_time:([0-9.]+)", line)
        if m:
            cuts.append(round(float(m.group(1)), 2))
    return cuts


def detect_leading_silence(video_path: Path, noise_db: str = "-30dB", min_dur: float = 0.25) -> float:
    cmd = [
        "ffmpeg",
        "-i", str(video_path),
        "-af", f"silencedetect=noise={noise_db}:d={min_dur}",
        "-f", "null",
        "-",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="ignore")
    started_at_zero = False
    for line in proc.stderr.splitlines():
        m_start = re.search(r"silence_start:\s*([0-9.]+)", line)
        if m_start and float(m_start.group(1)) <= 0.15:
            started_at_zero = True
        m_end = re.search(r"silence_end:\s*([0-9.]+)", line)
        if started_at_zero and m_end:
            return round(min(float(m_end.group(1)), 2.5), 2)
    return 0.0


def find_windows_font() -> Optional[str]:
    candidates = [
        "C:/Windows/Fonts/arial.ttf",
        "C:/Windows/Fonts/msyh.ttc",
        "C:/Windows/Fonts/simhei.ttf",
    ]
    for p in candidates:
        if os.path.exists(p):
            # Escape colon for ffmpeg drawtext fontfile
            return p.replace(":", "\\:")
    return None


def cmd_inspect(args: argparse.Namespace) -> None:
    video_path = Path(args.input).resolve()
    if not video_path.exists():
        raise FileNotFoundError(f"Input video not found: {video_path}")

    out_dir = Path(args.out_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    meta = probe_video(video_path)
    cuts = detect_scene_cuts(video_path, threshold=args.scene_threshold)
    lead_silence = detect_leading_silence(video_path) if meta["has_audio"] else 0.0

    # Generate 1-fps contact sheet
    total_frames = max(1, math.ceil(meta["duration"] * args.fps))
    cols = min(5, total_frames)
    rows = math.ceil(total_frames / cols)
    font_opt = find_windows_font()
    drawtext = (
        f"drawtext=fontfile='{font_opt}':text='%{{pts\\:hms}}':x=8:y=8:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.75"
        if font_opt
        else "drawtext=text='%{pts\\:hms}':x=8:y=8:fontsize=22:fontcolor=yellow:box=1:boxcolor=black@0.75"
    )
    grid_path = out_dir / "contact_sheet.jpg"
    vf = f"fps={args.fps},scale=270:480,{drawtext},tile={cols}x{rows}"
    run_cmd([
        "ffmpeg", "-y",
        "-i", str(video_path),
        "-vf", vf,
        "-frames:v", "1",
        "-update", "1",
        str(grid_path),
    ])

    audio_path = None
    if meta["has_audio"]:
        audio_path = out_dir / "audio.mp3"
        run_cmd([
            "ffmpeg", "-y",
            "-i", str(video_path),
            "-vn", "-acodec", "libmp3lame", "-b:a", "96k",
            str(audio_path),
        ])

    report = {
        "metadata": meta,
        "scene_cuts_sec": cuts,
        "leading_silence_sec": lead_silence,
        "contact_sheet": str(grid_path),
        "audio_track": str(audio_path) if audio_path else None,
    }
    report_path = out_dir / "inspect_report.json"
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


def compute_keep_ranges(
    duration: float,
    trim_start: float,
    trim_end: float,
    cut_ranges: List[List[float]],
) -> List[Tuple[float, float]]:
    start_bound = max(0.0, trim_start)
    end_bound = max(start_bound, duration - max(0.0, trim_end))
    if end_bound <= start_bound:
        raise ValueError("Trim bounds leave no remaining video duration.")

    # Normalize & merge cut ranges
    cuts = []
    for seg in cut_ranges:
        s, e = float(seg[0]), float(seg[1])
        if e > s:
            cuts.append((max(start_bound, s), min(end_bound, e)))
    cuts.sort()

    merged: List[Tuple[float, float]] = []
    for s, e in cuts:
        if e <= s:
            continue
        if not merged or s > merged[-1][1]:
            merged.append((s, e))
        else:
            merged[-1] = (merged[-1][0], max(merged[-1][1], e))

    keeps: List[Tuple[float, float]] = []
    cursor = start_bound
    for s, e in merged:
        if s > cursor + 0.05:
            keeps.append((round(cursor, 3), round(s, 3)))
        cursor = max(cursor, e)
    if end_bound > cursor + 0.05:
        keeps.append((round(cursor, 3), round(end_bound, 3)))

    if not keeps:
        raise ValueError("Cut ranges removed the entire video.")
    return keeps


def build_atempo_chain(speed: float) -> str:
    """Build chained atempo filters for arbitrary speed factors."""
    factors: List[float] = []
    rem = speed
    while rem > 2.0:
        factors.append(2.0)
        rem /= 2.0
    while rem < 0.5:
        factors.append(0.5)
        rem /= 0.5
    factors.append(rem)
    return ",".join(f"atempo={f:.4f}" for f in factors)


def escape_ffmpeg_path(p: Path) -> str:
    s = str(p.resolve()).replace("\\", "/")
    s = s.replace(":", "\\:")
    s = s.replace("'", "\\'")
    return s


def cmd_fix(args: argparse.Namespace) -> None:
    video_path = Path(args.input).resolve()
    if not video_path.exists():
        raise FileNotFoundError(f"Input video not found: {video_path}")

    out_path = Path(args.output).resolve()
    out_path.parent.mkdir(parents=True, exist_ok=True)

    plan: Dict[str, Any] = {}
    if args.plan:
        plan = json.loads(Path(args.plan).read_text(encoding="utf-8"))

    meta = probe_video(video_path)
    duration = meta["duration"]

    trim_start = float(args.trim_start if args.trim_start is not None else plan.get("trim_start", 0.0))
    if args.auto_trim_silence and trim_start == 0.0 and meta["has_audio"]:
        trim_start = detect_leading_silence(video_path)

    trim_end = float(args.trim_end if args.trim_end is not None else plan.get("trim_end", 0.0))
    cut_ranges = plan.get("cut_ranges", [])
    blur_boxes = plan.get("blur_boxes", [])
    speed = float(args.speed if args.speed is not None else plan.get("speed", 1.20))
    strip_bgm = bool(args.strip_bgm or plan.get("strip_bgm", False))
    audio_replace = args.audio_replace or plan.get("audio_replace")
    subtitle_ass = args.subtitle_ass or plan.get("subtitle_ass")
    width = int(plan.get("width", 1080))
    height = int(plan.get("height", 1920))
    fps = int(plan.get("fps", 30))

    keeps = compute_keep_ranges(duration, trim_start, trim_end, cut_ranges)
    has_audio = meta["has_audio"] and not audio_replace

    filter_parts: List[str] = []

    # 1. Trim & concat kept segments
    concat_inputs: List[str] = []
    for idx, (s, e) in enumerate(keeps):
        filter_parts.append(f"[0:v]trim=start={s}:end={e},setpts=PTS-STARTPTS[v{idx}]")
        concat_inputs.append(f"[v{idx}]")
        if has_audio:
            filter_parts.append(f"[0:a]atrim=start={s}:end={e},asetpts=PTS-STARTPTS[a{idx}]")
            concat_inputs.append(f"[a{idx}]")

    if len(keeps) == 1:
        v_cur = "[v0]"
        a_cur = "[a0]" if has_audio else None
    else:
        a_flag = 1 if has_audio else 0
        out_tags = "[vcat][acat]" if has_audio else "[vcat]"
        filter_parts.append(f"{''.join(concat_inputs)}concat=n={len(keeps)}:v=1:a={a_flag}{out_tags}")
        v_cur = "[vcat]"
        a_cur = "[acat]" if has_audio else None

    # 2. Scale & pad/crop to standardized 1080x1920 9:16
    v_scaled = "[vstd]"
    filter_parts.append(
        f"{v_cur}scale={width}:{height}:force_original_aspect_ratio=increase,"
        f"crop={width}:{height},setsar=1,fps={fps}{v_scaled}"
    )
    v_cur = v_scaled

    # 3. Apply blur boxes over prohibited text regions (coordinates in 1080x1920 space)
    for b_idx, box in enumerate(blur_boxes):
        bx = int(box["x"])
        by = int(box["y"])
        bw = int(box["w"])
        bh = int(box["h"])
        bs = float(box.get("start", 0.0))
        be = float(box.get("end", 9999.0))
        sigma = int(box.get("blur", 18))
        v_base = f"[vb{b_idx}]"
        v_crop = f"[vc{b_idx}]"
        v_blur = f"[vbl{b_idx}]"
        v_next = f"[vo{b_idx}]"
        filter_parts.append(f"{v_cur}split=2{v_base}{v_crop}")
        filter_parts.append(f"{v_crop}crop={bw}:{bh}:{bx}:{by},boxblur={sigma}:2{v_blur}")
        filter_parts.append(
            f"{v_base}{v_blur}overlay={bx}:{by}:enable='between(t,{bs},{be})'{v_next}"
        )
        v_cur = v_next

    # 4. Speed adjustment (video + audio)
    if abs(speed - 1.0) > 1e-3:
        v_spd = "[vspd]"
        filter_parts.append(f"{v_cur}setpts=PTS/{speed:.4f}{v_spd}")
        v_cur = v_spd
        if a_cur:
            a_spd = "[aspd]"
            filter_parts.append(f"{a_cur}{build_atempo_chain(speed)}{a_spd}")
            a_cur = a_spd

    # 5. Vocal-focus EQ if strip_bgm requested (reduces low rumble & high music shimmer)
    if strip_bgm and a_cur:
        a_clean = "[aclean]"
        filter_parts.append(
            f"{a_cur}highpass=f=180,lowpass=f=3800,afftdn=nf=-20,dynaudnorm=f=150:g=15{a_clean}"
        )
        a_cur = a_clean

    # 6. Burn ASS subtitles if provided
    if subtitle_ass:
        ass_escaped = escape_ffmpeg_path(Path(subtitle_ass))
        v_sub = "[vsub]"
        filter_parts.append(f"{v_cur}subtitles='{ass_escaped}'{v_sub}")
        v_cur = v_sub

    cmd = ["ffmpeg", "-y", "-i", str(video_path)]
    if audio_replace:
        cmd.extend(["-i", str(Path(audio_replace).resolve())])

    cmd.extend(["-filter_complex", ";".join(filter_parts)])
    cmd.extend(["-map", v_cur])

    if audio_replace:
        cmd.extend(["-map", "1:a:0", "-shortest"])
    elif a_cur:
        cmd.extend(["-map", a_cur])

    cmd.extend([
        "-c:v", "libx264",
        "-profile:v", "high",
        "-level:v", "4.0",
        "-pix_fmt", "yuv420p",
        "-crf", "20",
        "-preset", "medium",
        "-c:a", "aac",
        "-b:a", "96k",
        "-ar", "44100",
        "-ac", "2",
        "-map_metadata", "-1",
        "-movflags", "+faststart",
        str(out_path),
    ])

    run_cmd(cmd)
    out_meta = probe_video(out_path)
    summary = {
        "status": "ok",
        "input": str(video_path),
        "output": str(out_path),
        "kept_ranges_sec": keeps,
        "speed": speed,
        "blur_boxes_count": len(blur_boxes),
        "strip_bgm": strip_bgm,
        "input_duration": duration,
        "output_duration": out_meta["duration"],
        "output_resolution": f"{out_meta['width']}x{out_meta['height']}",
    }
    print(json.dumps(summary, ensure_ascii=False, indent=2))


def main() -> None:
    parser = argparse.ArgumentParser(description="Qianchuan Video Compliance Inspection & Repair Tool")
    sub = parser.add_subparsers(dest="command", required=True)

    p_ins = sub.add_parser("inspect", help="Inspect video, detect cuts, and generate timestamped frame grid")
    p_ins.add_argument("input", help="Path to input video")
    p_ins.add_argument("--out-dir", required=True, help="Directory to save contact sheet, audio, and JSON report")
    p_ins.add_argument("--fps", type=float, default=1.0, help="Frames per second for contact sheet (default: 1.0)")
    p_ins.add_argument("--scene-threshold", type=float, default=0.25, help="Scene cut threshold (default: 0.25)")
    p_ins.set_defaults(func=cmd_inspect)

    p_fix = sub.add_parser("fix", help="Apply compliance edits and Qianchuan-standard export")
    p_fix.add_argument("input", help="Path to input video")
    p_fix.add_argument("-o", "--output", required=True, help="Path to output MP4")
    p_fix.add_argument("--plan", help="Optional JSON repair plan file")
    p_fix.add_argument("--trim-start", type=float, default=None, help="Seconds to trim from start")
    p_fix.add_argument("--trim-end", type=float, default=None, help="Seconds to trim from end")
    p_fix.add_argument("--auto-trim-silence", action="store_true", help="Auto-trim leading silence if trim-start=0")
    p_fix.add_argument("--speed", type=float, default=None, help="Playback speed multiplier (e.g. 1.20 or 1.25)")
    p_fix.add_argument("--strip-bgm", action="store_true", help="Apply vocal-focus audio filtering to reduce BGM")
    p_fix.add_argument("--audio-replace", help="Optional replacement audio file (MP3/WAV)")
    p_fix.add_argument("--subtitle-ass", help="Optional ASS subtitle file to burn onto video")
    p_fix.set_defaults(func=cmd_fix)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
