import { CodeBlock, DataTable, PipelineFlow, PitfallCallout, SectionHeading, TipCallout } from "@/components/content-blocks";
import type { Lesson } from "@/lib/types";

const scanning: Lesson = {
  slug: "security-scanning",
  title: "Quét bảo mật: SAST, SCA, secret, IaC",
  summary: "CodeQL, Trivy, dependency-review, zizmor, secret scanning — mỗi công cụ bắt loại lỗi nào, và khi nào nên chặn hay chỉ cảnh báo.",
  minutes: 14,
  goals: [
    "Phân biệt SAST, SCA, secret scanning, IaC/misconfig scanning",
    "Biết khi nào một scan nên là gate (chặn) và khi nào là advisory (cảnh báo)",
    "Đẩy kết quả lên tab Security bằng SARIF",
  ],
  body: (
    <>
      <SectionHeading id="tool-map">Bản đồ công cụ</SectionHeading>
      <DataTable
        head={["Loại", "Hỏi gì", "Công cụ trong 2 repo", "Khi nào chạy"]}
        rows={[
          ["SAST", "Code mình viết có lỗ hổng không? (SQLi, XSS…)", "GitHub CodeQL", "Mọi PR + main"],
          ["SCA", "Thư viện mình dùng có CVE không?", "Trivy fs, dependency-review-action", "Mọi PR"],
          ["Secret scan", "Có lỡ commit key/token không?", "Trivy secret, GitHub push protection", "PR + lúc push"],
          ["IaC / misconfig", "Dockerfile, Helm chart cấu hình sai?", "Trivy misconfig (kèm Helm values)", "Mọi PR"],
          ["Image scan", "Image cuối có package dính CVE?", "Trivy image", "Sau build"],
          ["Workflow lint", "Chính pipeline có lỗ hổng?", "zizmor", "Mọi PR"],
          ["Posture", "Repo có theo best practice bảo mật?", "OpenSSF Scorecard", "Định kỳ"],
        ]}
      />

      <SectionHeading id="codeql">SAST với CodeQL</SectionHeading>
      <CodeBlock>{`
codeql:
  runs-on: ubuntu-24.04
  permissions:
    contents: read
    security-events: write   # đẩy kết quả lên tab Security
  steps:
    - uses: actions/checkout@<sha>
      with: { persist-credentials: false }
    - uses: github/codeql-action/init@<sha>
      with:
        languages: java-kotlin   # hoặc javascript-typescript
        build-mode: none         # Java không cần build để phân tích
    - uses: github/codeql-action/analyze@<sha>
`}</CodeBlock>

      <SectionHeading id="trivy">Trivy: một công cụ, nhiều scanner</SectionHeading>
      <p>Repo GitOps chạy Trivy hai lần trên filesystem: một lần xuất báo cáo SARIF (luôn đẩy lên), một lần làm cổng chặn.</p>
      <CodeBlock>{`
# 1) Báo cáo: mọi mức độ, đẩy lên tab Security
trivy fs . --scanners vuln,secret,misconfig \\
  --helm-values deploy/chart/ci/test-values.yaml \\
  --format sarif --output trivy-fs.sarif

# 2) Cổng: chỉ HIGH/CRITICAL đã có bản vá mới làm fail
trivy fs . --scanners vuln,secret,misconfig \\
  --helm-values deploy/chart/ci/test-values.yaml \\
  --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1
`}</CodeBlock>
      <TipCallout title="Vì sao --ignore-unfixed?">
        CVE chưa có bản vá thì bạn không làm gì được ngay; chặn pipeline vì nó chỉ khiến mọi người tắt luôn scanner. Hãy
        chặn những gì <em>sửa được</em>, và theo dõi phần còn lại ở tab Security.
      </TipCallout>

      <SectionHeading id="gate-vs-advisory">Gate hay advisory?</SectionHeading>
      <p>Câu hỏi quyết định: <strong>fail ở bước này có ngăn được điều xấu không?</strong></p>
      <DataTable
        head={["Tình huống", "Lựa chọn", "Lý do"]}
        rows={[
          [
            "Scan image trước khi push (repo GitOps: quét image.tar)",
            <strong key="1">Gate</strong>,
            "Image có CVE nghiêm trọng không bao giờ lên registry",
          ],
          [
            "Scan image sau khi đã push (repo Beginner)",
            <strong key="2">Advisory</strong>,
            "Image đã nằm trên registry, fail cũng không thu hồi được; giá trị là đưa kết quả lên tab Security",
          ],
          ["dependency-review trên PR", <strong key="3">Gate (high)</strong>, "Chặn ngay khi PR thêm dependency có lỗ hổng"],
        ]}
      />

      <SectionHeading id="secret">Secret: chặn từ lúc push</SectionHeading>
      <p>
        Bật <strong>Secret scanning + Push protection</strong> (Settings → Code security): GitHub từ chối{" "}
        <code>git push</code> chứa secret. Đây là lớp tốt nhất vì nó chặn <em>trước</em> khi secret vào lịch sử Git.
        Các scanner trong CI (gitleaks, Trivy secret) chỉ báo <em>sau khi</em> secret đã bị commit.
      </p>
      <PitfallCallout>
        Secret đã lọt vào lịch sử Git thì xoá commit là không đủ — phải <strong>đổi (rotate) giá trị gốc</strong>.
      </PitfallCallout>

      <SectionHeading id="zizmor">Lint chính pipeline với zizmor</SectionHeading>
      <p>
        Pipeline là code có quyền cao nhất trong repo (push image, ký, ghi vào main). zizmor phát hiện: template
        injection, <code>permissions</code> quá rộng, action chưa pin SHA, checkout giữ lại credential (
        <code>artipacked</code>). Khi có lý do chính đáng để vi phạm, ghi chú ngay tại dòng đó:
      </p>
      <CodeBlock>{`
- uses: actions/checkout@<sha>
  with:
    persist-credentials: true # zizmor: ignore[artipacked] — job này cần push commit
`}</CodeBlock>

      <SectionHeading id="dependency-update">Giữ dependency luôn mới</SectionHeading>
      <p>
        Pin mọi thứ (để tái lập được) nhưng pin mà không cập nhật thì thành nợ bảo mật. Hai repo minh hoạ hai công cụ:
      </p>
      <DataTable
        head={["", "Dependabot", "Renovate"]}
        rows={[
          ["Cài đặt", "Có sẵn trong GitHub, file .github/dependabot.yml", "Cài GitHub App, file renovate.json"],
          ["npm / Maven / Actions / Docker", "Có", "Có"],
          ["Chart trong Argo CD Application (targetRevision)", "Không", "Có (manager argocd)"],
          ["Version nằm trong Makefile, workflow…", "Không", "Có (regex manager)"],
          ["Pin action dạng @sha # vX.Y.Z", "Có", "Có (helpers:pinGitHubActionDigests)"],
        ]}
      />
      <CodeBlock title=".github/dependabot.yml">{`
version: 2
updates:
  - package-ecosystem: npm
    directory: /
    schedule: { interval: weekly }
    commit-message: { prefix: build, prefix-development: chore }
    groups:
      dev-dependencies: { dependency-type: development }
  - package-ecosystem: github-actions
    directory: /
    schedule: { interval: weekly }
    commit-message: { prefix: ci }
  - package-ecosystem: docker
    directory: /
    schedule: { interval: weekly }
`}</CodeBlock>
      <p>
        Prefix commit theo Conventional Commits (<code>build:</code>, <code>ci:</code>) để release-please phân loại đúng.
        Mỗi PR của bot đi qua <strong>đúng pipeline như PR của người</strong>.
      </p>
    </>
  ),
  quiz: [
    {
      q: "CodeQL thuộc loại scan nào?",
      options: ["SCA", "SAST", "Image scan"],
      answer: 1,
      explain: "SAST phân tích chính source code của bạn; SCA kiểm tra thư viện bên thứ ba.",
    },
    {
      q: "Image đã được push lên registry rồi mới scan. Scan đó nên là gì?",
      options: ["Gate — fail pipeline", "Advisory — báo cáo lên tab Security"],
      answer: 1,
      explain: "Fail lúc này không thu hồi được image; muốn chặn thì phải scan trước khi push.",
    },
    {
      q: "Công cụ nào theo dõi được version Helm chart trong Argo CD Application?",
      options: ["Dependabot", "Renovate"],
      answer: 1,
      explain: "Renovate có manager argocd; Dependabot không hỗ trợ.",
    },
  ],
};

const supplyChain: Lesson = {
  slug: "supply-chain-security",
  title: "Supply-chain: ký, SBOM, SLSA provenance",
  summary: "Chứng minh image do ai build, từ source nào: Sigstore keyless, cosign, SLSA, SBOM, attestation và cổng verify trước khi deploy.",
  minutes: 20,
  goals: [
    "Hiểu vì sao digest thôi là chưa đủ",
    "Ký keyless bằng OIDC của GitHub (Sigstore: Fulcio + Rekor)",
    "Phân biệt chữ ký, SLSA provenance và SBOM",
    "Viết cổng verify ghim đúng workflow và đúng ref",
  ],
  body: (
    <>
      <SectionHeading id="the-problem">Digest chưa đủ</SectionHeading>
      <p>
        Digest (<code>sha256:…</code>) bảo đảm <em>image không bị đổi</em>. Nhưng nó không trả lời{" "}
        <strong>ai build image này, từ source nào</strong>. Kẻ có quyền push registry vẫn đẩy được image độc hại, rồi trỏ
        cấu hình deploy tới digest của nó. Supply-chain security trả lời câu hỏi “nguồn gốc” đó bằng ba thứ gắn vào image:
      </p>
      <DataTable
        head={["Artifact", "Tạo bằng", "Chứng minh"]}
        rows={[
          ["Chữ ký image", <code key="1">cosign sign</code>, "Image được đẩy lên bởi đúng workflow, trên đúng nhánh của repo này"],
          ["SLSA provenance", <code key="2">actions/attest(-build-provenance)</code>, "Build từ commit nào, workflow nào, runner nào"],
          ["SBOM (SPDX / CycloneDX)", "buildkit sbom: true hoặc Trivy", "Image chứa những thành phần gì — để tra CVE về sau"],
        ]}
      />

      <SectionHeading id="keyless">Ký keyless với Sigstore</SectionHeading>
      <p>
        Ký truyền thống cần một cặp khoá: khoá bí mật phải cất ở đâu đó, phải xoay vòng, và chính nó thành mục tiêu tấn
        công. <strong>Keyless</strong> bỏ khoá dài hạn đi:
      </p>
      <PipelineFlow
        label="Luồng ký keyless"
        steps={[
          { name: "Job CI", note: "id-token: write" },
          { name: "GitHub OIDC", note: "cấp token cho lần chạy này" },
          { name: "Fulcio", note: "chứng chỉ sống ~10 phút" },
          { name: "cosign sign", note: "ký digest" },
          { name: "Rekor", note: "log công khai, không xoá được" },
        ]}
      />
      <p>Danh tính ký chính là workflow + ref đã chạy:</p>
      <CodeBlock>{`
issuer : https://token.actions.githubusercontent.com
subject: https://github.com/<owner>/<repo>/.github/workflows/ci.yml@refs/heads/main
`}</CodeBlock>
      <CodeBlock title="Bước ký trong CI">{`
permissions:
  id-token: write       # OIDC token -> chứng chỉ Sigstore
  packages: write
  attestations: write
steps:
  - uses: sigstore/cosign-installer@<sha>
  - name: Sign (keyless, theo digest)
    env:
      IMAGE: \${{ steps.image.outputs.ref }}   # ghcr.io/owner/repo@sha256:...
    run: cosign sign --yes "$IMAGE"
  - uses: actions/attest-build-provenance@<sha>
    with:
      subject-name: ghcr.io/owner/repo
      subject-digest: \${{ steps.build.outputs.digest }}
      push-to-registry: true
`}</CodeBlock>
      <TipCallout>Luôn ký <strong>theo digest</strong>, không theo tag. Tag có thể bị trỏ sang image khác sau khi bạn ký.</TipCallout>

      <SectionHeading id="slsa">SLSA là gì, đạt mức nào?</SectionHeading>
      <p>
        SLSA (Supply-chain Levels for Software Artifacts) là thang đo độ tin cậy của quá trình build. Cấu hình ở 2 repo
        đạt <strong>SLSA Build L2</strong>: provenance do nền tảng build (GitHub Actions) sinh ra và ký, người viết
        workflow không giả mạo được. Lên <strong>L3</strong> cần đưa phần build + attest vào một reusable workflow ở{" "}
        <em>repo khác được tin cậy</em>, để chính các bước build trong repo này không can thiệp được vào quá trình ký.
      </p>

      <SectionHeading id="verify">Cổng verify trước khi deploy</SectionHeading>
      <p>
        Ký mà không ai kiểm thì vô nghĩa. Repo Beginner có <code>scripts/verify-image.sh</code> — <strong>một bản dùng
        chung</strong> cho cả staging lẫn production (hai bản sao của một cổng bảo mật sớm muộn sẽ lệch nhau). Nó kiểm ba
        điều:
      </p>
      <CodeBlock title="scripts/verify-image.sh (rút gọn)">{`
set -euo pipefail
IMAGE="\${1:?usage: verify-image.sh <image@sha256:digest>}"

# 0. Chỉ nhận digest, không bao giờ nhận tag
case "$IMAGE" in *@sha256:*) ;; *) echo "refusing a tag" >&2; exit 1 ;; esac

# 1. AI ký: đúng workflow, và ĐÚNG REF (main hoặc tag v*)
cosign verify \\
  --certificate-identity-regexp "^https://github.com/$REPO/\\.github/workflows/reusable-docker\\.yml@refs/(heads/main|tags/v.+)$" \\
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \\
  "$IMAGE"

# 2. CÁI GÌ được ký: có SLSA provenance trỏ về đúng repo/workflow
gh attestation verify "oci://$IMAGE" --repo "$REPO" \\
  --signer-workflow "$REPO/.github/workflows/reusable-docker.yml"

# 3. SBOM có tồn tại
docker buildx imagetools inspect "$IMAGE" --format '{{ json .SBOM }}' | grep -q SPDX
`}</CodeBlock>
      <PitfallCallout title="Cạm bẫy: không ghim ref">
        Nếu regexp chỉ ghim tên file workflow mà để ref tự do (<code>@.+$</code>), bất kỳ ai có quyền write đều có thể đẩy
        một nhánh tuỳ ý gọi workflow đó, tạo ra chữ ký hợp lệ và đi thẳng qua cổng production. Luôn ghim{" "}
        <code>refs/heads/main</code> (hoặc tag release).
      </PitfallCallout>
      <PitfallCallout title="Cạm bẫy: dấu chấm trong regexp">
        <code>.yml</code> trong regexp nghĩa là “ký tự bất kỳ rồi yml”. Hãy escape: <code>\.yml</code>.
      </PitfallCallout>
      <p>
        Repo GitOps làm thêm một bước: CI <strong>tự verify ngay sau khi ký</strong>. Nếu bước này fail thì Kyverno trong
        cluster chắc chắn cũng từ chối — tốt hơn là fail sớm với thông báo rõ ràng.
      </p>

      <SectionHeading id="reproducible">Reproducible build</SectionHeading>
      <p>
        <code>SOURCE_DATE_EPOCH</code> (lấy từ thời điểm commit) + <code>rewrite-timestamp=true</code> khiến layer giống
        hệt nhau giữa các lần build. Lưu ý: digest của <em>image index</em> vẫn thay đổi vì provenance nhúng{" "}
        <code>buildStartedOn</code>. Giá trị thật là <strong>verifiable rebuild</strong>: một job clone lại source, build
        lại amd64 <em>không dùng cache</em>, rồi so digest của manifest từng nền tảng với bản đã publish. Khớp ⇒ image
        trên registry đúng là thứ sinh ra từ source này.
      </p>
      <TipCallout>Reproducible build mà không có job nào kiểm chứng thì chỉ là một dòng config.</TipCallout>
    </>
  ),
  quiz: [
    {
      q: "Trong ký keyless, “khoá” thực chất là gì?",
      options: [
        "Một private key lưu trong GitHub Secrets",
        "OIDC token của đúng lần chạy workflow, đổi lấy chứng chỉ ngắn hạn",
        "Mật khẩu registry",
      ],
      answer: 1,
      explain: "Fulcio cấp chứng chỉ ngắn hạn cho danh tính OIDC; chữ ký được ghi vào Rekor. Không có khoá dài hạn nào để lộ.",
    },
    {
      q: "Vì sao cổng verify phải ghim ref (refs/heads/main)?",
      options: [
        "Để chạy nhanh hơn",
        "Để chữ ký từ một nhánh tuỳ ý không qua được cổng production",
        "Vì cosign bắt buộc",
      ],
      answer: 1,
      explain: "Không ghim ref thì ai có quyền write cũng mint được chữ ký hợp lệ từ nhánh riêng.",
    },
    {
      q: "SBOM dùng để làm gì?",
      options: ["Chứng minh ai ký image", "Liệt kê thành phần trong image để tra CVE", "Tăng tốc build"],
      answer: 1,
      explain: "Khi một CVE mới công bố, SBOM cho biết ngay image nào bị ảnh hưởng.",
    },
  ],
};

export const devsecops = { title: "Phần 2 · DevSecOps", lessons: [scanning, supplyChain] };
