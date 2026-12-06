import { CodeBlock, DataTable, PipelineFlow, PitfallCallout, SectionHeading, TipCallout } from "@/components/content-blocks";
import type { Lesson } from "@/lib/types";

const release: Lesson = {
  slug: "release-automation-versioning",
  title: "Release tự động & quản lý phiên bản",
  summary: "Semver, release-please, CHANGELOG tự sinh, và bài học “một workflow sở hữu main” để tag luôn trỏ đúng digest được deploy.",
  minutes: 12,
  goals: [
    "Hiểu semver và cách Conventional Commits quyết định version",
    "Cấu hình release-please",
    "Tránh lỗi hai workflow cùng build một commit",
  ],
  body: (
    <>
      <SectionHeading id="semver">Semantic Versioning</SectionHeading>
      <p>
        <code>MAJOR.MINOR.PATCH</code> — ví dụ <code>1.4.2</code>. Tăng MAJOR khi phá vỡ tương thích, MINOR khi thêm tính
        năng, PATCH khi sửa lỗi. Nếu commit tuân theo Conventional Commits, máy tự tính được version tiếp theo.
      </p>

      <SectionHeading id="release-please">release-please</SectionHeading>
      <p>Mỗi lần push vào <code>main</code>, release-please đọc các commit mới và:</p>
      <ol>
        <li>Mở (hoặc cập nhật) một <strong>Release PR</strong> chứa: version mới trong <code>package.json</code> + CHANGELOG.</li>
        <li>Khi bạn merge Release PR: tạo tag <code>vX.Y.Z</code> và GitHub Release.</li>
      </ol>
      <CodeBlock title="release-please-config.json">{`
{
  "packages": {
    ".": {
      "release-type": "node",
      "include-v-in-tag": true,
      "changelog-sections": [
        { "type": "feat", "section": "Features" },
        { "type": "fix", "section": "Bug Fixes" },
        { "type": "perf", "section": "Performance" },
        { "type": "chore", "section": "Chores", "hidden": true }
      ]
    }
  }
}
`}</CodeBlock>
      <CodeBlock title="cd.yml">{`
release-please:
  if: github.event_name == 'push' && github.ref == 'refs/heads/main'
  permissions:
    contents: write
    pull-requests: write
  outputs:
    release_created: \${{ steps.rp.outputs.release_created }}
    version: \${{ steps.rp.outputs.version }}
  steps:
    - id: rp
      uses: googleapis/release-please-action@<sha> # v4
      with:
        config-file: release-please-config.json
        manifest-file: .release-please-manifest.json
`}</CodeBlock>
      <p>
        Thiết lập kèm theo: bật <strong>squash merge</strong> và lấy tiêu đề PR làm commit message — nhờ vậy mỗi PR là
        một commit chuẩn Conventional Commits trên <code>main</code>.
      </p>

      <SectionHeading id="one-workflow-owns-main">Bài học: một workflow sở hữu main</SectionHeading>
      <p>Repo Beginner từng có hai file cùng chạy khi push <code>main</code>: một cho release-please (có build image), một cho CD (cũng build image).</p>
      <PitfallCallout title="Chuyện gì đã xảy ra">
        Release PR merge vào <code>main</code> → <strong>cả hai</strong> workflow chạy trên cùng commit → hai lần build
        → <strong>hai digest khác nhau</strong> (provenance nhúng thời điểm build). Một digest được deploy, digest kia nhận
        tag <code>vX.Y.Z</code> và <code>latest</code>; ai xong sau thì thắng. Tag release không còn trỏ vào thứ đang chạy.
      </PitfallCallout>
      <p>
        Cách sửa: gộp thành <strong>một</strong> <code>cd.yml</code>. Job release-please chạy trước và trả ra{" "}
        <code>version</code>; job build nhận version đó làm tag phụ. Mỗi commit đúng một lần build, nên tag, chữ ký và thứ
        được deploy luôn là cùng một digest.
      </p>
      <CodeBlock>{`
build-push:
  needs: [quality, release-please]
  uses: ./.github/workflows/reusable-docker.yml
  with:
    # rỗng nếu commit này không phải release commit -> không gắn tag semver
    version: \${{ needs.release-please.outputs.version }}
`}</CodeBlock>
      <TipCallout title="Một chi tiết hay">
        Tag do release-please tạo bằng <code>GITHUB_TOKEN</code> <strong>không kích hoạt workflow mới</strong> (GitHub cố
        ý chặn để tránh vòng lặp). Vì vậy trigger <code>tags: [&apos;v*&apos;]</code> chỉ dành cho tag bạn đẩy tay.
      </TipCallout>
    </>
  ),
  quiz: [
    {
      q: "Hai workflow cùng build một commit gây ra vấn đề gì?",
      options: ["Tốn phút chạy, ngoài ra không sao", "Hai digest khác nhau — tag release có thể không trỏ vào thứ được deploy", "Build fail"],
      answer: 1,
      explain: "Build không bit-identical ở cấp index (provenance có timestamp), nên hai lần build = hai digest.",
    },
    {
      q: "Tag tạo bởi GITHUB_TOKEN có kích hoạt workflow on: push: tags không?",
      options: ["Có", "Không"],
      answer: 1,
      explain: "Sự kiện do GITHUB_TOKEN tạo ra không kích hoạt workflow mới (trừ workflow_dispatch/repository_dispatch).",
    },
  ],
};

const buildOnce: Lesson = {
  slug: "build-once-promote-by-digest",
  title: "Build một lần, promote theo digest",
  summary: "Artifact bất biến đi qua mọi môi trường: image.tar, digest thay vì tag, staging tự động, production qua phê duyệt.",
  minutes: 14,
  goals: [
    "Hiểu nguyên tắc build once, deploy many",
    "Vì sao tham chiếu image bằng digest chứ không bằng tag",
    "Thiết kế luồng staging → production có phê duyệt",
  ],
  body: (
    <>
      <SectionHeading id="classic-failure">Lỗi kinh điển</SectionHeading>
      <p>
        “Staging chạy tốt, production lại hỏng.” Nguyên nhân thường là hai môi trường thực ra chạy <strong>hai artifact
        khác nhau</strong>: build lại cho từng môi trường, hoặc dùng tag di động như <code>latest</code> mà ai đó đã đẩy
        đè.
      </p>

      <SectionHeading id="principles">Nguyên tắc</SectionHeading>
      <ol>
        <li>Image được build <strong>đúng một lần</strong>.</li>
        <li>Mọi kiểm tra (scan, e2e) chạy trên <strong>chính artifact đó</strong>.</li>
        <li>Mọi môi trường tham chiếu image bằng <strong>digest</strong> (<code>repo:tag@sha256:…</code>). Tag chỉ để người đọc.</li>
        <li>Promote = <strong>copy con trỏ digest</strong> sang môi trường tiếp theo. Không build lại, không đổi tag.</li>
      </ol>

      <SectionHeading id="image-tar">image.tar: build một lần, kiểm rồi mới đẩy</SectionHeading>
      <PipelineFlow
        label="Luồng artifact trong repo GitOps"
        steps={[
          { name: "build", note: "→ image.tar" },
          { name: "Trivy gate", note: "quét tar" },
          { name: "SBOM", note: "CycloneDX" },
          { name: "e2e", note: "load tar vào kind" },
          { name: "publish", note: "skopeo copy tar → GHCR" },
          { name: "sign + attest", note: "theo digest" },
        ]}
      />
      <CodeBlock title="build: xuất ra file, không push">{`
- uses: docker/build-push-action@<sha>
  with:
    context: app
    tags: \${{ env.IMAGE }}:\${{ github.sha }}
    outputs: type=docker,dest=\${{ runner.temp }}/image.tar
- run: trivy image --input "$RUNNER_TEMP/image.tar" --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1
- uses: actions/upload-artifact@<sha>
  with:
    name: image
    path: \${{ runner.temp }}/image.tar
    retention-days: 1
`}</CodeBlock>
      <CodeBlock title="publish: đẩy đúng file đã qua e2e">{`
- uses: actions/download-artifact@<sha>
  with: { name: image, path: \${{ runner.temp }} }
- id: push
  run: |
    skopeo copy --digestfile digest.txt \\
      "docker-archive:$RUNNER_TEMP/image.tar" "docker://$IMAGE:$GITHUB_SHA"
    echo "digest=$(cat digest.txt)" >> "$GITHUB_OUTPUT"
`}</CodeBlock>
      <p>
        Đánh đổi: thêm một bước upload/download vài chục MB giữa các job. Đổi lại: thứ chạy ở production{" "}
        <strong>chính xác từng byte</strong> là thứ đã qua test, scan, e2e và đã chạy ở staging.
      </p>

      <SectionHeading id="two-ways-to-approve">Hai cách phê duyệt production</SectionHeading>
      <DataTable
        head={["", "Approval gate (repo Beginner)", "PR promote (repo GitOps)"]}
        rows={[
          ["Cơ chế", <span key="1">Job có <code>environment: production</code> + Required reviewers</span>, <span key="2">Workflow <code>promote.yml</code> mở PR copy <code>image.yaml</code> staging → production</span>],
          ["Phê duyệt", "Bấm Approve trên trang Actions", "Review + merge PR (CODEOWNERS)"],
          ["Ai đẩy vào cluster", "Job CI (cần credential cluster)", "Argo CD tự kéo từ Git (CI không có credential)"],
          ["Lịch sử phát hành", "Lịch sử các lần chạy workflow", <span key="3"><code>git log deploy/envs/production/image.yaml</code></span>],
          ["Rollback", "Chạy lại deploy với digest cũ", <span key="4"><code>git revert</code> PR promote</span>],
        ]}
      />
      <CodeBlock title="Approval gate">{`
deploy-production:
  needs: [build-push, deploy-staging]
  environment: production     # dừng ở đây chờ Required reviewers
  steps:
    - name: Verify signature, provenance and SBOM
      env:
        IMAGE: \${{ needs.build-push.outputs.image }}
      run: bash scripts/verify-image.sh "$IMAGE"
    - name: Deploy
      run: helm upgrade --install app ./chart --set image.digest=...   # hoặc kubectl / ssh
`}</CodeBlock>
      <CodeBlock title="promote.yml (ý chính)">{`
on:
  workflow_dispatch:
    inputs:
      from: { type: choice, options: [staging], default: staging }
      to:   { type: choice, options: [production], default: production }
jobs:
  open-pr:
    permissions: { contents: write, pull-requests: write }
    steps:
      - run: |
          cp deploy/envs/$FROM/image.yaml deploy/envs/$TO/image.yaml
          git switch -c "promote/$TO-\${new::7}"
          git commit -am "deploy($TO): promote demo-service \${new::7}"
          git push origin HEAD
          gh pr create --title "deploy($TO): promote …" --body-file body.md
`}</CodeBlock>
      <p>
        PR promote còn tự sinh <strong>changelog</strong> (<code>git log old..new -- app deploy/chart</code>), digest,
        link build và checklist (“staging đã Healthy? không có alert SLO?”). <strong>Merge chính là phê duyệt.</strong>
      </p>
      <PitfallCallout>
        Dù dùng cách nào, mỗi cổng deploy phải <strong>verify chữ ký trước khi deploy</strong>, và staging với production
        phải dùng <em>cùng một</em> đoạn kiểm tra.
      </PitfallCallout>
    </>
  ),
  quiz: [
    {
      q: "Promote từ staging lên production nghĩa là gì?",
      options: ["Build lại image với tag production", "Copy nguyên digest đã chạy ở staging", "Đổi tag latest"],
      answer: 1,
      explain: "Không build lại, không đổi tag — chỉ đưa cùng một digest sang môi trường tiếp theo.",
    },
    {
      q: "Vì sao repo GitOps scan image.tar thay vì scan image trên registry?",
      options: ["Nhanh hơn", "Để image có CVE nghiêm trọng không bao giờ lên registry", "Trivy không đọc được registry"],
      answer: 1,
      explain: "Quét trước khi push biến scan thành một cổng chặn thật sự.",
    },
  ],
};

export const releaseAndDeploy = { title: "Phần 3 · Release & Deploy", lessons: [release, buildOnce] };
