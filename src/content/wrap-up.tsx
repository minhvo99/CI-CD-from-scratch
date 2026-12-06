import { CodeBlock, DataTable, SectionHeading, TipCallout } from "@/components/content-blocks";
import type { Lesson } from "@/lib/types";

const journey: Lesson = {
  slug: "end-to-end-change-journey",
  title: "Hành trình của một thay đổi (tổng hợp)",
  summary: "Ghép mọi mảnh lại: từ lúc mở PR tới production, chuỗi tin cậy, mô hình mối đe doạ, ADR và những gì cố ý không làm.",
  minutes: 15,
  goals: [
    "Nhìn toàn cảnh pipeline đầy đủ từ commit tới production",
    "Hiểu chuỗi tin cậy: mỗi mắt xích chỉ tin mắt xích ngay trước",
    "Biết ghi lại quyết định bằng ADR",
  ],
  body: (
    <>
      <SectionHeading id="eight-steps">8 bước từ PR tới production</SectionHeading>
      <ol className="journey">
        <li><strong>Mở PR.</strong> Song song: test + coverage, CodeQL, Trivy + zizmor + dependency-review, deploy-lint (chart, schema, kubeconform, policy), build. Sau build là e2e trên một cluster kind tạm với PSA restricted.</li>
        <li><strong>Merge vào main.</strong> Pipeline chạy lại. Khi mọi job xanh, <code>publish</code> đẩy <em>đúng file image.tar đã qua e2e</em> lên GHCR, ký keyless, gắn SLSA + SBOM, tự verify.</li>
        <li><strong>CI ghi vào Git, không đụng cluster.</strong> Job deploy-staging commit tag + digest vào <code>deploy/envs/staging/image.yaml</code>.</li>
        <li><strong>Argo CD kéo về</strong> trong khoảng một phút và cập nhật Rollout ở <code>app-staging</code>.</li>
        <li><strong>Kyverno chặn ở cửa.</strong> Pod chỉ được tạo khi image có chữ ký của <code>ci.yml@refs/heads/main</code> và provenance từ repo này.</li>
        <li><strong>Canary.</strong> 50% pod chạy bản mới; Prometheus đo lỗi của riêng các pod đó; dưới 99% → tự abort.</li>
        <li><strong>Promote.</strong> Chạy workflow promote → PR copy <code>image.yaml</code> staging → production, kèm changelog. Merge = phê duyệt.</li>
        <li><strong>Production.</strong> Canary 20% → 50% → 100% có phân tích; alert SLO canh chừng phần còn lại của tháng.</li>
      </ol>

      <SectionHeading id="chain-of-trust">Chuỗi tin cậy</SectionHeading>
      <DataTable
        head={["Bước", "Bảo đảm", "Ai kiểm tra"]}
        rows={[
          ["Commit vào main", "Đã qua review và mọi check", "GitHub ruleset"],
          ["Image trên GHCR", "Đúng artifact đã qua e2e và Trivy", "Cùng một file tar, digest trong log"],
          ["Chữ ký", "Do ci.yml@refs/heads/main tạo, ghi vết trên Rekor", "Kyverno, cosign verify"],
          ["SLSA provenance", "Build từ repo này, ref main, commit cụ thể", "Kyverno, gh attestation verify"],
          ["image.yaml", "Thay đổi production phải qua PR được duyệt", "CODEOWNERS + ruleset"],
          ["Pod chạy", "Đúng digest, đạt baseline và PSA restricted", "Kyverno + Pod Security Admission"],
        ]}
      />

      <SectionHeading id="threat-model">Mô hình mối đe doạ (rút gọn)</SectionHeading>
      <DataTable
        head={["Mối đe doạ", "Biện pháp", "Rủi ro còn lại"]}
        rows={[
          ["Dependency có CVE", "Trivy fs + image, dependency-review, Renovate/Dependabot", "CVE chưa có bản vá"],
          ["Action bên thứ ba bị chiếm, đẩy đè tag", "Pin SHA, zizmor, bot cập nhật có review", "Reviewer không phát hiện commit độc"],
          ["Secret bị commit", "Push protection, Trivy secret, Sealed Secrets", "Secret đã lộ trong lịch sử → phải rotate"],
          ["Image giả trên registry", "Ký keyless + provenance, Kyverno fail-closed", "Workflow trên main bị sửa độc (CODEOWNERS cho .github/)"],
          ["Sửa production không qua review", "CODEOWNERS + ruleset", "Admin bypass"],
          ["Release lỗi lan ra mọi người dùng", "Canary tự abort, alert burn-rate", "Lỗi không biểu hiện bằng 5xx (sai dữ liệu)"],
          ["Container bị chiếm quyền", "distroless, non-root, read-only FS, drop ALL, egress chỉ DNS", "Lỗ hổng kernel/runtime"],
        ]}
      />

      <SectionHeading id="adr">ADR: ghi lại “vì sao”</SectionHeading>
      <p>
        Architecture Decision Record là một file Markdown ngắn cho mỗi quyết định quan trọng: <strong>Bối cảnh → Quyết
        định → Hệ quả → Phương án đã cân nhắc</strong>. Repo GitOps có 8 ADR (monorepo, build một lần, ký keyless,
        Kyverno, canary, Sealed Secrets, Renovate, những gì không làm). Sáu tháng sau, ADR trả lời câu “sao lại làm thế
        này?” mà không cần hỏi ai.
      </p>
      <CodeBlock title="docs/adr/0009-ten-quyet-dinh.md">{`
# ADR-0009: <Tên quyết định>
- Trạng thái: Đề xuất | Chấp nhận | Thay thế bởi ADR-xxxx
- Ngày: 2026-12-06

## Bối cảnh
Vấn đề là gì, ràng buộc nào.

## Quyết định
Chọn gì, cụ thể ra sao.

## Hệ quả
Được gì, mất gì, phải làm thêm gì.

## Phương án đã cân nhắc
Vì sao không chọn A, B.
`}</CodeBlock>

      <SectionHeading id="deliberately-not-done">Những gì cố ý không làm</SectionHeading>
      <p>Kiến trúc tốt cần ranh giới. Mỗi thành phần thêm vào là thêm thứ phải nâng cấp, giám sát và hiểu.</p>
      <DataTable
        head={["Không làm", "Khi nào nên thêm"]}
        rows={[
          ["Cluster production riêng", "Đăng ký cluster vào Argo CD, đổi ApplicationSet sang cluster/matrix generator"],
          ["SLSA Build L3", "Chuyển build + attest sang reusable workflow ở repo riêng được tin cậy"],
          ["Traffic router cho canary", "Khi cần chia đúng 5% traffic: thêm trafficRouting (ingress/Gateway API)"],
          ["Service mesh", "Nhiều service gọi nhau, cần mTLS hoặc chính sách theo danh tính"],
          ["External Secrets + Vault", "Lên cloud có secret store"],
          ["Loki, Tempo/OpenTelemetry", "Cần log tập trung và tracing"],
          ["Kargo / Argo CD Image Updater", "Nhiều stage, cần verification gate tự động giữa các stage"],
          ["Ingress + TLS, SSO cho Argo CD", "Cluster dùng chung, nhiều người dùng"],
        ]}
      />
      <TipCallout>
        Ghi rõ những gì <em>không</em> làm cũng quan trọng như ghi những gì làm: người đọc hiểu đó là quyết định có chủ
        đích chứ không phải bỏ sót.
      </TipCallout>
    </>
  ),
  quiz: [
    {
      q: "Kẻ tấn công có quyền push GHCR và sửa được image.yaml. Họ có chạy được image tự build không?",
      options: ["Có", "Không — image không có chữ ký từ ci.yml trên main nên Kyverno từ chối"],
      answer: 1,
      explain: "Có quyền push registry vẫn không đủ để chạy code — đó là mục tiêu của cả chuỗi tin cậy.",
    },
  ],
};

const practice: Lesson = {
  slug: "hands-on-labs-and-roadmap",
  title: "Thực hành & lộ trình tự học",
  summary: "Các bài lab theo cấp độ, checklist cho pipeline của bạn, và bảng thuật ngữ tra nhanh.",
  minutes: 10,
  goals: ["Có danh sách bài lab cụ thể để tự làm", "Checklist để đánh giá pipeline của chính bạn", "Tra nhanh thuật ngữ"],
  body: (
    <>
      <SectionHeading id="lab-1">Cấp 1 · CI cơ bản (repo CI-CD-Beginner)</SectionHeading>
      <ol>
        <li>Bấm <strong>Use this template</strong> để tạo repo từ CI-CD-Beginner.</li>
        <li>Chạy local: <code>npm ci && npm run lint && npm run typecheck && npm test</code>.</li>
        <li><code>docker build -t ci-cd . && docker run -p 3000:3000 ci-cd</code>, rồi <code>curl localhost:3000/health</code>.</li>
        <li>Tạo Environments <code>staging</code>, <code>production</code>; bật Required reviewers cho production.</li>
        <li>Import ruleset <code>.github/rulesets/main-branch-protection.json</code>; mở PR đầu tiên và khớp tên status check.</li>
        <li>Mở một PR tiêu đề sai chuẩn (<code>update stuff</code>) để thấy <em>Lint PR title</em> chặn lại.</li>
        <li>Merge một PR <code>feat: …</code>, xem release-please mở Release PR; merge nó và xem tag + image cùng digest.</li>
      </ol>
      <CodeBlock title="Tự verify image như cổng deploy">{`
GITHUB_REPOSITORY=<owner>/<repo> GH_TOKEN=$(gh auth token) \\
  bash scripts/verify-image.sh ghcr.io/<owner>/<repo>@<digest>
`}</CodeBlock>

      <SectionHeading id="lab-2">Cấp 2 · GitOps trên laptop (repo CI-CD-Kubernetes-GitOps)</SectionHeading>
      <p>Cần Docker ≥ 8 GB RAM, kind, kubectl, helm ≥ 3.14, make.</p>
      <CodeBlock>{`
make up        # tạo cluster kind, cài Argo CD, phần còn lại do GitOps dựng
make status    # lần đầu 5–10 phút
make ui        # Argo CD :8080 · Grafana :3000 · Prometheus :9090 · Rollouts :3100
make password  # mật khẩu admin Argo CD
`}</CodeBlock>
      <ol>
        <li>Sửa câu chào trong <code>GreetingService.java</code>, mở PR, merge; xem bot commit <code>deploy(staging)</code> và Rollout chạy.</li>
        <li>Bật <code>APP_CHAOS_ERROR_RATE: &quot;0.5&quot;</code> để thấy canary tự abort.</li>
        <li><code>gh workflow run promote.yml</code>, review PR promote, merge, xem production canary 20 → 50 → 100%.</li>
        <li>Rollback bằng <code>git revert</code> PR promote.</li>
        <li>Thử apply một Pod image chưa ký để thấy Kyverno từ chối.</li>
        <li><code>printf &apos;s3cr3t&apos; | make seal ENV=staging</code> và đưa secret vào values.</li>
      </ol>

      <SectionHeading id="checklist">Checklist cho pipeline của bạn</SectionHeading>
      <ul className="checklist">
        <li>main được bảo vệ: chỉ merge qua PR, CI xanh, cấm force-push</li>
        <li>CI chạy trên PR, dev chạy được đúng các lệnh đó ở local</li>
        <li>Action pin theo SHA; <code>permissions</code> tối thiểu; không nội suy <code>{"${{ }}"}</code> vào <code>run:</code></li>
        <li>Có SAST, SCA, secret scan (push protection), scan image</li>
        <li>Dockerfile multi-stage, non-root, base image pin digest</li>
        <li>Build một lần; mọi môi trường dùng digest</li>
        <li>Image được ký + có provenance + SBOM; cổng deploy verify trước khi chạy</li>
        <li>Production có phê duyệt (approval gate hoặc PR promote)</li>
        <li>Rollback được trong vài phút, đã từng thử</li>
        <li>Có SLO, alert theo burn-rate, runbook cho từng alert</li>
        <li>Dependency được bot cập nhật đều đặn</li>
        <li>Quyết định quan trọng có ADR</li>
      </ul>

      <SectionHeading id="glossary">Thuật ngữ tra nhanh</SectionHeading>
      <DataTable
        head={["Thuật ngữ", "Giải thích ngắn"]}
        rows={[
          ["Artifact", "Sản phẩm của build (image, jar, bundle) được đưa đi deploy"],
          ["Digest", "Mã băm sha256 định danh bất biến một image; khác tag (có thể bị trỏ lại)"],
          ["GHCR", "GitHub Container Registry — ghcr.io"],
          ["SAST / SCA", "Phân tích tĩnh code của bạn / phân tích thư viện bên thứ ba"],
          ["SARIF", "Định dạng chuẩn kết quả scan, hiển thị trong tab Security của GitHub"],
          ["SBOM", "Software Bill of Materials — danh sách thành phần trong artifact"],
          ["SLSA", "Thang đo độ tin cậy của quá trình build (L1–L3)"],
          ["Provenance", "Bản khai nguồn gốc: build từ commit/workflow/runner nào"],
          ["Sigstore / cosign / Fulcio / Rekor", "Hệ sinh thái ký keyless / CLI ký / CA cấp chứng chỉ ngắn hạn / log minh bạch"],
          ["OIDC", "Giao thức danh tính; GitHub cấp token OIDC cho từng lần chạy job"],
          ["GitOps", "Git là nguồn sự thật; agent trong cluster tự đồng bộ theo Git"],
          ["Drift", "Cluster lệch khỏi trạng thái mô tả trong Git"],
          ["Admission controller", "Thành phần chặn/sửa request tạo resource trong Kubernetes (Kyverno, PSA)"],
          ["Canary", "Phát hành cho một phần nhỏ trước, đo, rồi mới mở rộng"],
          ["SLI / SLO / Error budget", "Chỉ số đo / mục tiêu / phần lỗi được phép"],
          ["Burn rate", "Tốc độ tiêu error budget so với mức đều đặn"],
          ["ADR", "Architecture Decision Record — tài liệu ghi lại một quyết định kiến trúc"],
        ]}
      />
    </>
  ),
  quiz: [
    {
      q: "Thứ gì giúp phát hiện secret TRƯỚC khi nó vào lịch sử Git?",
      options: ["gitleaks trong CI", "GitHub push protection", "Trivy image scan"],
      answer: 1,
      explain: "Push protection từ chối git push chứa secret; scanner trong CI chỉ báo sau khi đã commit.",
    },
  ],
};

export const wrapUp = { title: "Phần 5 · Tổng kết", lessons: [journey, practice] };
