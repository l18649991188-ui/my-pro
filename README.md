# AI E-Commerce Video Assistant

An open-source AI e-commerce short-video planning workspace and practical Python/Agent toolkit for short-video production, ad compliance repair, variant generation, and Douyin Qianchuan media buying diagnostics.

一款开源的 **AI 电商短视频策划助手与实战工具集**，包含 Web 策划工作台以及面向电商短视频制作、合规修复、混剪裂变与千川投流诊断的自动化脚本和 Agent Skills。

---

## Features / 核心功能

### 1. Web Planning Workspace (`app/`, `db/`, `lib/`, `knowledge/`)
- Built with **Next.js 16**, **React 19**, **Tailwind CSS 4**, **Drizzle ORM**, and **Cloudflare Workers (`vinext` / `wrangler`)**.
- Interactive video planning canvas (`PlannerCanvas.tsx`) and `/api/plans` backend for structuring e-commerce short-video scripts, hooks, and shot lists.
- Built-in e-commerce knowledge base (`knowledge/`) for product selling points and conversion structure.

### 2. E-Commerce Video & Media Buying Skills (`skills/`)
- **`qianchuan-media-buyer`**: Break-even ROI / CPA calculator (including return rate, platform commission, shipping insurance) and 4-quadrant CSV/XLSX campaign diagnostics (`scripts/qc_calculator_and_diag.py`).
- **`qianchuan-video-fix`**: Automated inspection, pacing adjustment, and 1080×1920 standard re-encoding for Douyin / Qianchuan ad video compliance (`scripts/qc_video_fix.py`).
- **`short-video-fission`**: Silence-aware segmentation, cross-video remixing, subtle audio/visual deduplication, and optional Whisper subtitle generation for talking-head videos.
- **`video-variant-maker`**: Batch A/B test variant generator for self-owned / licensed e-commerce video assets.

---

## Project Structure / 项目结构

```text
ai-ecommerce-video-assistant/
├── app/                    # Next.js App Router pages, PlannerCanvas & API routes
├── db/                     # Drizzle ORM schema & database utilities
├── drizzle/                # Database migrations
├── knowledge/              # E-commerce video planning knowledge base
├── lib/                    # Shared helpers and business logic
├── public/                 # Static assets
├── skills/                 # Agent Skills & Python automation scripts
│   ├── qianchuan-media-buyer/
│   ├── qianchuan-video-fix/
│   ├── short-video-fission/
│   └── video-variant-maker/
├── LICENSE                 # MIT License
└── package.json
```

---

## Quick Start / 快速开始

### Prerequisites
- Node.js `>= 22.13.0` and `pnpm`
- Python `>= 3.10` and `ffmpeg` (for video processing scripts in `skills/`)

### Run the Web App
```bash
pnpm install
pnpm dev
```

### Build for Production
```bash
pnpm build
pnpm start
```

---

## License / 开源协议

This project is licensed under the [MIT License](LICENSE).
