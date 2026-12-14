#!/usr/bin/env python3
"""
Short Video Fission (口播短视频一键混剪裂变)
Generates deduplicated talking-head/voiceover variants from a folder of approved videos.
"""

import argparse
import os
import random
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

VIDEO_EXTS = {".mp4", ".mov", ".mkv", ".avi", ".m4v"}
AUDIO_EXTS = {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}


def run_cmd(cmd: list[str], check: bool = True) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=check,
    )


def get_duration(video_path: Path) -> float:
    res = run_cmd([
        "ffprobe", "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        str(video_path),
    ])
    return float(res.stdout.strip())


def detect_speech_segments(
    video_path: Path,
    noise_db: float = -35.0,
    min_silence: float = 0.35,
    min_seg_len: float = 2.0,
) -> list[tuple[float, float]]:
    """Split video at natural speech pauses using FFmpeg silencedetect."""
    duration = get_duration(video_path)
    res = run_cmd(
        [
            "ffmpeg", "-i", str(video_path),
            "-af", f"silencedetect=noise={noise_db}dB:d={min_silence}",
            "-f", "null", "-",
        ],
        check=False,
    )
    silence_starts = [float(m) for m in re.findall(r"silence_start:\s*([0-9.]+)", res.stderr)]
    silence_ends = [float(m) for m in re.findall(r"silence_end:\s*([0-9.]+)", res.stderr)]

    cut_points = [0.0]
    for s, e in zip(silence_starts, silence_ends):
        mid = (s + e) / 2.0
        if mid - cut_points[-1] >= min_seg_len and duration - mid >= min_seg_len:
            cut_points.append(mid)
    cut_points.append(duration)

    return [(cut_points[i], cut_points[i + 1]) for i in range(len(cut_points) - 1)]


def format_srt_time(seconds: float) -> str:
    ms = int(round((seconds - int(seconds)) * 1000))
    s = int(seconds) % 60
    m = (int(seconds) // 60) % 60
    h = int(seconds) // 3600
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def generate_srt(audio_or_video: Path, srt_path: Path, model_name: str = "base") -> bool:
    """Transcribe speech to SRT using faster-whisper or openai-whisper."""
    try:
        from faster_whisper import WhisperModel
        model = WhisperModel(model_name, device="auto", compute_type="int8")
        segments, _ = model.transcribe(str(audio_or_video), language="zh", vad_filter=True)
        lines = []
        for idx, seg in enumerate(segments, 1):
            text = seg.text.strip()
            if not text:
                continue
            lines.append(f"{idx}\n{format_srt_time(seg.start)} --> {format_srt_time(seg.end)}\n{text}\n")
        srt_path.write_text("\n".join(lines), encoding="utf-8")
        return len(lines) > 0
    except ImportError:
        pass

    try:
        import whisper
        model = whisper.load_model(model_name)
        result = model.transcribe(str(audio_or_video), language="zh")
        lines = []
        for idx, seg in enumerate(result.get("segments", []), 1):
            text = seg["text"].strip()
            if not text:
                continue
            lines.append(f"{idx}\n{format_srt_time(seg['start'])} --> {format_srt_time(seg['end'])}\n{text}\n")
        srt_path.write_text("\n".join(lines), encoding="utf-8")
        return len(lines) > 0
    except ImportError:
        return False


def escape_ffmpeg_path(path: Path) -> str:
    """Escape path for FFmpeg subtitles filter on Windows/POSIX."""
    s = str(path.resolve()).replace("\\", "/")
    if len(s) >= 2 and s[1] == ":":
        s = s[0] + "\\:" + s[2:]
    return s


def random_subtitle_style(rng: random.Random) -> str:
    """Return a randomized ASS force_style string for visual deduplication."""
    primary_colors = [
        "&H00FFFFFF",  # White
        "&H0000FFFF",  # Yellow
        "&H0080FFFF",  # Light Yellow
        "&H00FFFF80",  # Cyan-ish
    ]
    outline_colors = [
        "&H00000000",  # Black
        "&H00202020",  # Dark Gray
        "&H00000080",  # Dark Red
    ]
    font_size = rng.choice([18, 20, 22])
    margin_v = rng.choice([45, 60, 75])
    primary = rng.choice(primary_colors)
    outline = rng.choice(outline_colors)
    return (
        f"FontName=Microsoft YaHei,FontSize={font_size},"
        f"PrimaryColour={primary},OutlineColour={outline},"
        f"BorderStyle=1,Outline=2,Shadow=1,Alignment=2,MarginV={margin_v}"
    )


def build_variant(
    source_clips: list[tuple[Path, float, float]],
    output_path: Path,
    tmp_dir: Path,
    rng: random.Random,
    enable_mirror: bool,
    enable_subtitles: bool,
    whisper_model: str,
    bgm_files: list[Path] | None = None,
    bgm_volume: float = 0.15,
) -> dict:
    """Concatenate clips (if >1), apply A/V dedup tweaks, and optionally burn subtitles."""
    # 1. Prepare base video (concat if multiple segments)
    if len(source_clips) == 1 and source_clips[0][1] == 0.0:
        base_video = source_clips[0][0]
    else:
        seg_files = []
        for idx, (src, start, end) in enumerate(source_clips):
            seg_file = tmp_dir / f"seg_{idx:03d}.mp4"
            run_cmd([
                "ffmpeg", "-y",
                "-ss", f"{start:.3f}", "-to", f"{end:.3f}",
                "-i", str(src),
                "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30",
                "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                "-c:a", "aac", "-ar", "44100", "-ac", "2",
                str(seg_file),
            ])
            seg_files.append(seg_file)

        concat_list = tmp_dir / "concat.txt"
        concat_list.write_text(
            "\n".join(f"file '{f.as_posix()}'" for f in seg_files),
            encoding="utf-8",
        )
        base_video = tmp_dir / "base_concat.mp4"
        run_cmd([
            "ffmpeg", "-y", "-f", "concat", "-safe", "0",
            "-i", str(concat_list),
            "-c", "copy",
            str(base_video),
        ])

    # 2. Deduplication parameters
    speed = rng.uniform(0.98, 1.03)
    zoom = rng.uniform(1.02, 1.06)
    brightness = rng.uniform(-0.03, 0.03)
    contrast = rng.uniform(0.97, 1.04)
    saturation = rng.uniform(0.96, 1.06)
    flipped = enable_mirror and rng.choice([True, False])

    vf_parts = [
        f"setpts={1.0 / speed:.5f}*PTS",
        "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
        f"scale=iw*{zoom:.4f}:ih*{zoom:.4f},crop=1080:1920",
        f"eq=brightness={brightness:.4f}:contrast={contrast:.4f}:saturation={saturation:.4f}",
    ]
    if flipped:
        vf_parts.append("hflip")

    # 3. Optional auto-subtitles
    sub_applied = False
    if enable_subtitles:
        srt_path = tmp_dir / "subs.srt"
        if generate_srt(base_video, srt_path, model_name=whisper_model):
            style = random_subtitle_style(rng)
            escaped = escape_ffmpeg_path(srt_path)
            vf_parts.append(f"subtitles='{escaped}':force_style='{style}'")
            sub_applied = True

    vf_parts.append("fps=30,format=yuv420p")
    vf_str = ",".join(vf_parts)
    af_str = f"atempo={speed:.5f}"

    bgm_used = None
    if bgm_files:
        bgm_used = rng.choice(bgm_files)
        filter_complex = (
            f"[0:v]{vf_str}[vout];"
            f"[0:a]{af_str}[a_orig];"
            f"[1:a]loudnorm=I=-32:TP=-2:LRA=7,volume={bgm_volume / 0.15:.3f}[a_bgm];"
            f"[a_orig][a_bgm]amix=inputs=2:duration=first:dropout_transition=2[aout]"
        )
        run_cmd([
            "ffmpeg", "-y",
            "-i", str(base_video),
            "-stream_loop", "-1", "-i", str(bgm_used),
            "-filter_complex", filter_complex,
            "-map", "[vout]", "-map", "[aout]",
            "-c:v", "libx264", "-preset", "medium", "-crf", "20",
            "-c:a", "aac", "-b:a", "128k", "-ar", "44100",
            "-map_metadata", "-1",
            "-movflags", "+faststart",
            str(output_path),
        ])
    else:
        run_cmd([
            "ffmpeg", "-y",
            "-i", str(base_video),
            "-vf", vf_str,
            "-af", af_str,
            "-c:v", "libx264", "-preset", "medium", "-crf", "20",
            "-c:a", "aac", "-b:a", "128k", "-ar", "44100",
            "-map_metadata", "-1",
            "-movflags", "+faststart",
            str(output_path),
        ])

    return {
        "file": output_path.name,
        "duration": round(get_duration(output_path), 2),
        "speed": round(speed, 3),
        "zoom": round(zoom, 3),
        "flipped": flipped,
        "subtitles": sub_applied,
        "bgm": bgm_used.name if bgm_used else None,
        "clips": len(source_clips),
    }


def main():
    parser = argparse.ArgumentParser(description="One-click short video fission for talking-head videos.")
    parser.add_argument("--input", required=True, help="Input folder containing approved videos")
    parser.add_argument("--output", required=True, help="Output folder for generated variants")
    parser.add_argument("--count", type=int, default=5, help="Number of variants to generate (default: 5)")
    parser.add_argument("--mode", choices=["auto", "remix", "single"], default="auto", help="Fission mode")
    parser.add_argument("--mirror", action="store_true", help="Allow random horizontal flip")
    parser.add_argument("--no-subtitles", action="store_true", help="Disable auto-subtitles")
    parser.add_argument("--whisper-model", default="base", help="Whisper model size (tiny/base/small/medium)")
    parser.add_argument("--bgm", default=None, help="Optional folder of BGM audio files")
    parser.add_argument("--bgm-volume", type=float, default=0.15, help="BGM volume ratio (default: 0.15)")
    parser.add_argument("--prefix", default="fission_", help="Output filename prefix (default: fission_)")
    parser.add_argument("--no-pad", action="store_true", help="Do not zero-pad output index (e.g. BGM1.mp4)")
    parser.add_argument("--seed", type=int, default=None, help="Random seed")
    args = parser.parse_args()

    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        print("ERROR: ffmpeg and ffprobe must be installed and on PATH.", file=sys.stderr)
        sys.exit(1)

    in_dir = Path(args.input)
    out_dir = Path(args.output)
    if not in_dir.is_dir():
        print(f"ERROR: Input folder not found: {in_dir}", file=sys.stderr)
        sys.exit(1)
    out_dir.mkdir(parents=True, exist_ok=True)

    videos = sorted([p for p in in_dir.iterdir() if p.is_file() and p.suffix.lower() in VIDEO_EXTS])
    if not videos:
        print(f"ERROR: No video files found in {in_dir}", file=sys.stderr)
        sys.exit(1)

    mode = args.mode
    if mode == "auto":
        mode = "remix" if len(videos) >= 2 else "single"

    rng = random.Random(args.seed)
    enable_subtitles = not args.no_subtitles

    bgm_files: list[Path] | None = None
    if args.bgm:
        bgm_dir = Path(args.bgm)
        if not bgm_dir.is_dir():
            print(f"ERROR: BGM folder not found: {bgm_dir}", file=sys.stderr)
            sys.exit(1)
        bgm_files = sorted([p for p in bgm_dir.iterdir() if p.is_file() and p.suffix.lower() in AUDIO_EXTS])
        if not bgm_files:
            print(f"ERROR: No audio files found in {bgm_dir}", file=sys.stderr)
            sys.exit(1)
        print(f"Found {len(bgm_files)} BGM audio file(s) in {bgm_dir}.")

    print(f"Found {len(videos)} input video(s). Mode: {mode}. Generating {args.count} variant(s)...")

    # Pre-detect speech segments for remix mode
    video_segments: dict[Path, list[tuple[float, float]]] = {}
    if mode == "remix":
        for v in videos:
            segs = detect_speech_segments(v)
            video_segments[v] = segs
            print(f"  [segment] {v.name}: {len(segs)} speech segment(s)")

    results = []
    for i in range(1, args.count + 1):
        idx_str = str(i) if args.no_pad else f"{i:03d}"
        out_file = out_dir / f"{args.prefix}{idx_str}.mp4"
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            if mode == "single":
                src = rng.choice(videos)
                clips = [(src, 0.0, get_duration(src))]
            else:
                # Pick a hook from one video, then 2-4 segments from any videos
                hook_vid = rng.choice(videos)
                hook_seg = video_segments[hook_vid][0]
                clips = [(hook_vid, hook_seg[0], hook_seg[1])]

                pool = [
                    (v, s[0], s[1])
                    for v, segs in video_segments.items()
                    for s in segs[1:]
                ]
                if not pool:
                    pool = [(v, s[0], s[1]) for v, segs in video_segments.items() for s in segs]

                k = min(len(pool), rng.randint(2, 4))
                clips.extend(rng.sample(pool, k))

            info = build_variant(
                source_clips=clips,
                output_path=out_file,
                tmp_dir=tmp_dir,
                rng=rng,
                enable_mirror=args.mirror,
                enable_subtitles=enable_subtitles,
                whisper_model=args.whisper_model,
                bgm_files=bgm_files,
                bgm_volume=args.bgm_volume,
            )
            results.append(info)
            bgm_info = f" | bgm={info['bgm']}" if info.get("bgm") else ""
            print(f"  [done] {info['file']} | {info['duration']}s | speed={info['speed']}x | zoom={info['zoom']}x | subs={info['subtitles']}{bgm_info}")

    print(f"\nAll {len(results)} variant(s) saved to: {out_dir}")


if __name__ == "__main__":
    main()
