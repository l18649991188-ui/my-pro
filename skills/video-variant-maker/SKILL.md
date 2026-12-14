---
name: video-variant-maker
description: >-
  Use when the user wants to batch-generate variants of THEIR OWN (self-shot,
  AI-generated or licensed) video for Qianchuan/Douyin A/B testing or
  multi-account distribution, e.g. "一键变体", "批量出多个版本", "加上我新生成的片段",
  "给自己的素材去重/做变体". It splices the user's newly generated clips into the
  head/middle/tail, applies light visual/audio tweaks, and outputs a folder of
  candidates for the user to pick from. Refuse to use it on videos the user does
  not own (reposted/downloaded third-party videos).
---

# Video Variant Maker (`video-variant-maker`)

Makes many candidate versions of the user's own video, each with newly generated clips added.
The user then picks the good ones in the output folder.

## Boundaries (read first)
- Only for videos the user owns or is licensed to use. If the source looks like a downloaded
  third-party video, or the user wants to hide a watermark or evade originality checks, **decline**
  and suggest filming or generating original footage instead.
- Variants must keep the real content and claims unchanged. Do not add exaggerated claims or
  fake before/after.
- Always run `self-media-compliance-review` on the picked variants before upload.

## Inputs to collect
1. Main video path (the user's own).
2. Folder of new generated clips (any mp4/mov, any size; they are auto-fitted to 1080x1920).
3. How many variants (default 10) and which placement modes (default all):
   `head` clip first, `tail` clip last, `middle` clip inserted at a scene cut, `both` head + tail.
4. Optional: `--no-fx` to splice only, no visual tweak. `--thumbs` to export a cover jpg per variant.

## Run
```powershell
python "C:\Users\Administrator\.gemini\config\skills\video-variant-maker\scripts\make_variants.py" "<main.mp4>" --clips "<clips_dir>" --out "<out_dir>" --count 10 --thumbs
```
Requires `ffmpeg` and `ffprobe` on PATH. Default output folder: next to the main video, in `variants_<name>`.

## What each variant changes
- Placement of the new clip(s): head / tail / middle (at a detected scene cut, else 30-70% point) / both.
- Which clip(s) from the pool are used (random, reproducible via `--seed`).
- Light tweaks on the main footage only: trim 0-0.4s at head/tail, zoom 100-108%,
  brightness/contrast/saturation +-small, audio volume +-5%.
- Normalized to 1080x1920, 30fps, H.264 + AAC, metadata stripped.
- Clips without audio get silent audio so concat does not fail.

## Output
- `<name>_vNN_<mode>.mp4` files, `manifest.csv` (exact parameters for each variant), optional jpg covers.
- Tell the user the folder path and how many succeeded. Do not pick for them unless asked.

## After picking
Offer: (1) compliance check of picked variants, (2) re-run with a different seed or more clips
if the pool of results is not enough.
