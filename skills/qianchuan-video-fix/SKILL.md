---
name: qianchuan-video-fix
description: >-
  Use this skill when the user wants to inspect, diagnose, or one-click repair
  Douyin / 巨量千川 (Qianchuan) ad videos that were rejected by audit (e.g.,
  cosmetic/skincare before-and-after comparison, exaggerated claims, prohibited
  hardcoded text) or wants to apply Qianchuan-style pacing and standard 1080x1920
  re-encoding before uploading.
---

# Qianchuan Video Compliance Repair Skill (`qianchuan-video-fix`)

This skill combines **multimodal compliance auditing** with **FFmpeg automated repair** to fix rejected Qianchuan ad creatives while preserving persuasive, compliant storytelling ("隐晦对比法").

## Reference Material
- Read [Cosmetics Audit Rules & Replacement Dictionary](./references/cosmetics-audit-rules.md) before designing a repair plan for skincare/cosmetic videos.

## Workflow

### Step 1: Inspect the Source Video
Run the inspection script to extract metadata, scene cuts, leading silence, a timestamped 1-fps contact sheet, and audio:

```powershell
python "C:\Users\Administrator\.gemini\config\skills\qianchuan-video-fix\scripts\qc_video_fix.py" inspect "<input_video.mp4>" --out-dir "<work_dir>"
```

Then visually inspect `<work_dir>\contact_sheet.jpg` (and the video/audio via `read_file` if needed) to pinpoint:
1. **Violating visual segments** (`cut_ranges`): exact `[start, end]` seconds showing same-person/same-area before-and-after skin/wrinkle comparisons or exaggerated visual effects.
2. **Violating hardcoded text overlays** (`blur_boxes`): bounding boxes `{x, y, w, h, start, end}` (in `1080x1920` coordinates) containing prohibited claims (e.g., "7天淡纹", "媲美医美", "消除颈纹").
3. **Violating voiceover sentences**: identify prohibited spoken phrases and propose compliant "隐晦对比" replacements from [cosmetics-audit-rules.md](./references/cosmetics-audit-rules.md).
4. **Dead intro / pacing**: note `leading_silence_sec` or slow title fade-ins to trim via `trim_start`.

### Step 2: Create a Repair Plan JSON (`plan.json`)
Write a `plan.json` in `<work_dir>` specifying only the edits needed:

```json
{
  "trim_start": 0.8,
  "trim_end": 0.0,
  "cut_ranges": [[4.2, 6.0]],
  "blur_boxes": [
    {"x": 120, "y": 240, "w": 840, "h": 160, "start": 0.0, "end": 3.5, "blur": 20}
  ],
  "speed": 1.25,
  "strip_bgm": false,
  "width": 1080,
  "height": 1920,
  "fps": 30
}
```

- If the original video is already content-compliant and only needs Qianchuan's crisp pacing & standardized re-encoding, set `cut_ranges: []`, `blur_boxes: []`, `trim_start: 0.8` (or `--auto-trim-silence`), and `speed: 1.25`.
- If voiceover contains prohibited claims, generate a clean compliant replacement voiceover and pass `--audio-replace <new_audio.mp3>` (plus optional `--subtitle-ass <subs.ass>`).

### Step 3: Execute One-Click Repair
Run the repair script:

```powershell
python "C:\Users\Administrator\.gemini\config\skills\qianchuan-video-fix\scripts\qc_video_fix.py" fix "<input_video.mp4>" -o "<output_fixed.mp4>" --plan "<work_dir>\plan.json"
```

Or quick CLI mode without a JSON plan:

```powershell
python "C:\Users\Administrator\.gemini\config\skills\qianchuan-video-fix\scripts\qc_video_fix.py" fix "<input_video.mp4>" -o "<output_fixed.mp4>" --trim-start 0.8 --speed 1.25 --strip-bgm
```

### Step 4: Verify the Output
1. Inspect the JSON summary printed by `qc_video_fix.py` (`output_duration`, `output_resolution`, `kept_ranges_sec`).
2. Run `inspect` on `<output_fixed.mp4>` or visually check key frames via `read_file` to confirm violating frames/text are cleanly removed and playback is smooth.
3. Report to the user:
   - Exact timestamps removed/blurred/modified
   - Compliance self-check summary against the Qianchuan rejection reason
   - Output file path ready for upload
