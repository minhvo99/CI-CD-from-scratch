# CI/CD từ con số 0

Website tĩnh (Next.js + TypeScript) để học **CI/CD, DevSecOps, Kubernetes và GitOps** bằng tiếng Việt.
Nội dung được tổng hợp từ hai repo thực chiến:

- [taovietducofficial/CI-CD-Beginner](https://github.com/taovietducofficial/CI-CD-Beginner) — GitHub Actions → Docker → GHCR, quality gate, scan, cosign, release-please, approval gate.
- [taovietducofficial/CI-CD-Kubernetes-GitOps](https://github.com/taovietducofficial/CI-CD-Kubernetes-GitOps) — build một lần, ký keyless + SLSA, Argo CD, Kyverno, Argo Rollouts canary, SLO burn-rate, Sealed Secrets.

## Lộ trình

| Phần | Bài |
|---|---|
| 1 · Nền tảng CI | CI/CD & DevOps là gì · GitHub Actions · Quality gate · Docker |
| 2 · DevSecOps | Quét bảo mật (SAST/SCA/secret/IaC) · Supply-chain (ký, SBOM, SLSA) |
| 3 · Release & Deploy | Release tự động · Build một lần, promote theo digest |
| 4 · Kubernetes & GitOps | Argo CD · Hardening + Kyverno + Sealed Secrets · Canary · SLO |
| 5 · Tổng kết | Hành trình một thay đổi · Thực hành, checklist, thuật ngữ |

Mỗi bài có mục tiêu, config minh hoạ và phần **Kiểm tra nhanh** (quiz).

## Chạy local

```bash
npm ci
npm run dev        # http://localhost:3000
npm run build      # xuất site tĩnh vào out/
```

## Cấu trúc

```
src/content/*.tsx       nội dung bài học, mỗi phần một file
                        (foundations, devsecops, release-and-deploy, kubernetes-gitops, wrap-up)
src/lib/lessons.ts      danh sách bài, thứ tự, điều hướng
src/components/         CodeBlock, PipelineFlow, DataTable, TipCallout, PitfallCallout,
                        SectionHeading (content-blocks.tsx), LessonQuiz, LessonSidebar
src/app/                layout, trang chủ, /lessons/[slug]
.github/workflows/      pages.yml: lint → typecheck → build → deploy GitHub Pages
.claude/skills/         Vercel Labs agent skills dùng khi viết site
```

Thêm bài mới: tạo một `Lesson` trong `src/content/<phần>.tsx` và đưa vào mảng `lessons` của phần đó.

## Deploy

`pages.yml` chạy trên mọi PR (lint, typecheck, build) và deploy lên GitHub Pages khi push `main`.
Bật một lần: **Settings → Pages → Source: GitHub Actions**.

## Vercel Labs skills

Site được viết theo [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills):
`vercel-react-best-practices`, `vercel-composition-patterns`, `web-design-guidelines` (xem `skills-lock.json`).

```bash
npx skills add vercel-labs/agent-skills
```
