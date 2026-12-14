---
name: short-video-fission
description: One-click short-video remix and fission for approved talking-head/voiceover (口播) videos without subtitles. Scans an input folder of approved videos, performs silence-aware segmentation & cross-video remixing, applies audio/visual deduplication tweaks (subtle speed/pitch, dynamic zoom, color jitter, optional mirror), optionally generates randomized styled subtitles via Whisper, and saves variants to an output folder. Use when the user asks to "混剪裂变", "批量裂变口播视频", or provides an input folder of finished videos and an output folder.
---

# Short Video Fission (口播短视频一键混剪裂变)

## Overview

This skill turns a folder of approved, subtitle-free talking-head/voiceover (`口播`) videos into multiple deduplicated variants saved in a target output folder.

## Workflow

1. **Collect Parameters** from the user (ask if missing):
   - **Input folder** (`--input`): Folder containing approved finished videos (`.mp4`, `.mov`, `.mkv`).
   - **Output folder** (`--output`): Folder where generated variants will be saved.
   - **Count** (`--count`, default `5`): Number of fission variants to generate.
   - **Mode** (`--mode`, default `auto`):
     - `remix`: Silence-aware segmentation across multiple input videos + cross-video recombination (keeps first hook intact, shuffles middle/end segments).
     - `single`: Single-video deduplication (keeps full narrative intact, applies dynamic zoom, subtle speed/pitch, color tweaks, optional mirror).
     - `auto`: Uses `remix` if 2+ videos are in the input folder, otherwise `single`.
   - **Auto-subtitles** (`--subtitles`, default `on` if `faster-whisper` or `openai-whisper` is installed, else `off`): Transcribes speech and burns in randomized subtitle styles (font color, outline, vertical position).
   - **Mirror** (`--mirror`, default `off`): Enable random horizontal flip (only when there is no text/logo in the background).

2. **Check Environment** before running:
   - Ensure `ffmpeg` and `ffprobe` are available on `PATH`.
   - Ensure `python` is available.
   - If `--subtitles` is requested, check if `faster_whisper` or `whisper` Python package is installed; if not, inform the user how to install (`pip install faster-whisper`) or run with `--no-subtitles`.

3. **Run the Fission Script**:
   ```powershell
   python "C:\Users\Administrator\.gemini\config\skills\short-video-fission\scripts\fission.py" `
     --input "<INPUT_FOLDER>" `
     --output "<OUTPUT_FOLDER>" `
     --count 5 `
     --mode auto
   ```
   Useful flags:
   - `--no-subtitles` to skip auto-subtitling.
   - `--mirror` to allow random horizontal flipping.
   - `--whisper-model small` (default `base`, options: `tiny`, `base`, `small`, `medium`).
   - `--seed 42` for reproducible runs.

4. **Report Results**:
   - List the generated video files in the output folder, their durations, and which techniques were applied (remix vs. single, subtitles on/off).
