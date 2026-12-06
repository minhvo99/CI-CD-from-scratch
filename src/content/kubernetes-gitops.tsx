import { CodeBlock, DataTable, PipelineFlow, PitfallCallout, SectionHeading, TipCallout } from "@/components/content-blocks";
import type { Lesson } from "@/lib/types";

const gitops: Lesson = {
  slug: "gitops-with-argo-cd",
  title: "GitOps với Argo CD",
  summary: "Pull model, Git là nguồn sự thật duy nhất, app-of-apps, ApplicationSet, sync wave, selfHeal — và vì sao CI không cần quyền vào cluster.",
  minutes: 18,
  goals: [
    "Phân biệt push model và pull model",
    "Hiểu cấu trúc repo GitOps: values.yaml (người sửa) và image.yaml (máy ghi)",
    "Đọc được Application, ApplicationSet, sync wave",
    "Hiểu rollback = git revert",
  ],
  body: (
    <>
      <SectionHeading id="push-vs-pull">Push model và pull model</SectionHeading>
      <DataTable
        head={["", "Push (CI deploy)", "Pull (GitOps)"]}
        rows={[
          ["Ai áp cấu hình vào cluster", "Job CI chạy kubectl/helm", "Agent trong cluster (Argo CD) tự kéo từ Git"],
          ["CI cần credential cluster?", "Có — kubeconfig nằm trong secret CI", <strong key="1">Không</strong>],
          ["Sửa tay trên cluster", "Âm thầm lệch khỏi Git (drift)", "Bị tự động sửa về đúng Git (selfHeal)"],
          ["Trạng thái mong muốn ở đâu", "Rải rác trong log các lần chạy", "Trong Git, có lịch sử và review"],
        ]}
      />
      <p>
        Trong repo GitOps, <strong>bước cuối của CI là một commit vào Git</strong>. Job <code>deploy-staging</code> chỉ
        ghi <code>tag</code> + <code>digest</code> mới vào <code>deploy/envs/staging/image.yaml</code>. Argo CD thấy commit
        trong vòng ~1 phút và cập nhật cluster.
      </p>
      <PipelineFlow
        label="Luồng GitOps"
        steps={[
          { name: "CI", note: "build · ký" },
          { name: "commit image.yaml", note: "deploy(staging): …" },
          { name: "Git (main)", note: "nguồn sự thật" },
          { name: "Argo CD", note: "poll 60s" },
          { name: "Cluster", note: "Rollout cập nhật" },
        ]}
      />

      <SectionHeading id="repo-structure">Tách cấu hình khỏi con trỏ release</SectionHeading>
      <DataTable
        head={["File", "Ai sửa", "Nội dung"]}
        rows={[
          [<code key="1">deploy/envs/&lt;env&gt;/values.yaml</code>, "Người, qua PR", "replicas, autoscaling, resources, canary steps"],
          [<code key="2">deploy/envs/&lt;env&gt;/image.yaml</code>, "CI (staging) / PR promote (production)", "tag + digest của build đang chạy"],
        ]}
      />
      <ul>
        <li>Bot chỉ ghi <code>image.yaml</code> → không bao giờ conflict với người đang sửa <code>values.yaml</code>.</li>
        <li><code>git log deploy/envs/production/image.yaml</code> chính là lịch sử phát hành production.</li>
        <li>CI dùng <code>paths-ignore</code> cho <code>image.yaml</code> để commit của bot không kích hoạt build mới.</li>
      </ul>
      <CodeBlock title="deploy/envs/staging/image.yaml (do CI ghi)">{`
image:
  tag: 3f9c2a1e…          # git SHA, để người đọc
  digest: sha256:7b1d…    # thứ thực sự được kéo về
`}</CodeBlock>

      <SectionHeading id="app-of-apps">App-of-apps và bootstrap</SectionHeading>
      <p>
        Thứ duy nhất cài bằng tay là Argo CD và một <em>root Application</em>. Root trỏ tới thư mục{" "}
        <code>deploy/argocd/apps/</code>, trong đó mỗi file lại là một Application — kể cả chính Argo CD (nó tự quản lý
        mình). Sau <code>make up</code>, mọi thứ còn lại được dựng theo <strong>sync wave</strong>:
      </p>
      <ol>
        <li>Wave −1: Argo Rollouts, Kyverno, Sealed Secrets, metrics-server, kube-prometheus-stack, Argo CD.</li>
        <li>Wave 0: policy.</li>
        <li>Wave 1: ứng dụng ở staging và production.</li>
      </ol>

      <SectionHeading id="applicationset">ApplicationSet: môi trường sinh ra từ Git</SectionHeading>
      <CodeBlock title="deploy/argocd/apps/demo-service.yaml (rút gọn)">{`
apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: demo-service
  annotations:
    argocd.argoproj.io/sync-wave: "1"
spec:
  goTemplate: true
  generators:
    - git:
        repoURL: https://github.com/<owner>/<repo>.git
        revision: main
        files:
          - path: deploy/envs/*/image.yaml   # mỗi file = một môi trường
  template:
    metadata:
      name: "demo-service-{{ .path.basename }}"
    spec:
      project: apps
      source:
        path: deploy/chart
        helm:
          valueFiles:
            - "../envs/{{ .path.basename }}/values.yaml"
            - "../envs/{{ .path.basename }}/image.yaml"
      destination:
        namespace: "app-{{ .path.basename }}"
      syncPolicy:
        automated:
          prune: true      # xoá resource không còn trong Git
          selfHeal: true   # sửa tay trên cluster sẽ bị đưa về đúng Git
        managedNamespaceMetadata:
          labels:
            pod-security.kubernetes.io/enforce: restricted
            workload-namespace: "true"
        syncOptions: [CreateNamespace=true]
`}</CodeBlock>
      <p>
        Một môi trường <strong>chỉ tồn tại khi đã có release</strong>: staging xuất hiện sau build đầu tiên trên main,
        production xuất hiện sau PR promote đầu tiên.
      </p>

      <SectionHeading id="appproject">AppProject: giới hạn quyền của Argo CD</SectionHeading>
      <p>
        AppProject <code>apps</code> chỉ được tạo một danh sách kind cố định, trong namespace <code>app-*</code>. Nó không
        tạo được ClusterRole, không động được tới <code>kyverno</code> hay <code>kube-system</code>. Chart thêm kind mới mà
        quên khai báo → sync fail với lỗi <em>resource … is not permitted in project apps</em>.
      </p>

      <SectionHeading id="rollback">Rollback là một commit</SectionHeading>
      <CodeBlock>{`
git log --oneline -- deploy/envs/production/image.yaml
git switch -c rollback/production
git revert <sha>
git push -u origin rollback/production
gh pr create --title "deploy(production): rollback demo-service"
`}</CodeBlock>
      <PitfallCallout>
        Đừng rollback bằng <code>kubectl</code>: với <code>selfHeal</code>, Argo CD sẽ đưa cluster về đúng trạng thái
        trong Git chỉ sau vài chục giây. Trong GitOps, <strong>sửa Git, không sửa cluster</strong>. Image cũ vẫn còn trên
        registry với chữ ký hợp lệ, nên rollback chỉ mất vài phút.
      </PitfallCallout>

      <SectionHeading id="monorepo">Monorepo hay hai repo?</SectionHeading>
      <p>
        Repo mẫu chọn <strong>monorepo</strong> (code + chart + cấu hình môi trường): một PR vừa đổi code vừa đổi chart,
        được test cùng nhau. Đánh đổi: ai có quyền write đều chạm được cấu hình production (giảm bằng CODEOWNERS + ruleset).
        Tổ chức cần tách quyền tuyệt đối thì chuyển sang hai repo — thiết kế <code>image.yaml</code> vẫn giữ nguyên.
      </p>
    </>
  ),
  quiz: [
    {
      q: "Trong pull model, CI có cần kubeconfig của cluster không?",
      options: ["Có", "Không"],
      answer: 1,
      explain: "CI chỉ commit vào Git; Argo CD chạy trong cluster tự kéo về.",
    },
    {
      q: "Bạn sửa replicas trực tiếp bằng kubectl trên một app có selfHeal: true. Chuyện gì xảy ra?",
      options: ["Giữ nguyên thay đổi", "Argo CD đưa về giá trị trong Git", "Argo CD xoá app"],
      answer: 1,
      explain: "selfHeal liên tục đồng bộ cluster về trạng thái mong muốn trong Git.",
    },
  ],
};

const hardening: Lesson = {
  slug: "kubernetes-hardening-kyverno",
  title: "Kubernetes hardening, Kyverno & Sealed Secrets",
  summary: "PSA restricted, policy-as-code với Kyverno (chạy cả ở CI lẫn cluster), verify chữ ký lúc tạo Pod, NetworkPolicy và secret trong Git.",
  minutes: 18,
  goals: [
    "Biết các lớp hardening cho workload",
    "Dùng Kyverno làm chốt chặn cuối, fail-closed",
    "Chạy cùng một policy ở CI và cluster, có test",
    "Đưa secret vào Git an toàn với Sealed Secrets",
  ],
  body: (
    <>
      <SectionHeading id="three-admission-layers">Ba lớp admission</SectionHeading>
      <DataTable
        head={["Lớp", "Cơ chế", "Kiểm tra"]}
        rows={[
          ["Pod Security Admission", <span key="1">Native, label namespace <code>pod-security.kubernetes.io/enforce: restricted</code></span>, "Không root, không privileged, drop ALL capabilities, seccomp"],
          [<code key="2">workload-baseline</code>, "Kyverno ValidatingPolicy (CEL)", "Có requests/limits, có probes, image từ đúng registry và pin digest"],
          [<code key="3">verify-image-provenance</code>, "Kyverno ImageValidatingPolicy", "Chữ ký keyless của ci.yml@main + SLSA provenance từ repo này"],
        ]}
      />
      <TipCallout title="Nguyên tắc">
        Thứ nền tảng đã làm được thì không viết lại: PSA đã lo securityContext, nên Kyverno không lặp lại phần đó.
      </TipCallout>

      <SectionHeading id="fail-closed">Fail-closed</SectionHeading>
      <p>
        <code>verify-image-provenance</code> dùng <code>failurePolicy: Fail</code>: nếu Kyverno không chạy thì Pod workload{" "}
        <strong>không được tạo</strong>. Kết quả: dù kẻ tấn công có quyền push registry <em>hoặc</em> sửa được{" "}
        <code>image.yaml</code>, họ vẫn không chạy được image tự build — image đó không có chữ ký từ workflow trên{" "}
        <code>main</code>.
      </p>
      <CodeBlock title="Thử: image chỉ có tag, không digest → bị từ chối">{`
kubectl -n app-staging apply --dry-run=server -f - <<'EOF'
apiVersion: v1
kind: Pod
metadata: { name: unsigned }
spec:
  containers:
    - name: app
      image: ghcr.io/<owner>/<repo>:latest
EOF
# -> denied: image must be pinned by digest / not signed by this repository's CI on main
`}</CodeBlock>

      <SectionHeading id="policy-as-code">Policy là code, và có test</SectionHeading>
      <ul>
        <li>
          <strong>Cùng policy chạy ở hai nơi</strong>: job <code>deploy-lint</code> chạy{" "}
          <code>kyverno apply</code> trên manifest đã render của mọi môi trường → PR vi phạm fail ngay lúc review, không
          đợi tới lúc deploy.
        </li>
        <li>
          <code>deploy/policies/tests/</code> có fixture: mỗi resource “xấu” vi phạm <em>đúng một</em> quy tắc;{" "}
          <code>kyverno test</code> chạy trong CI.
        </li>
        <li>
          Kiểm tra cả <strong>Rollout</strong>, không chỉ Pod: nếu chỉ chặn Pod, lỗi nằm im trong event của ReplicaSet;
          chặn Rollout thì Argo CD sync fail với thông báo rõ ràng.
        </li>
        <li>Phạm vi theo label <code>workload-namespace=true</code> — namespace nền tảng không bị ảnh hưởng.</li>
      </ul>
      <CodeBlock title="make lint (CI và local dùng chung)">{`
helm lint deploy/chart
helm template deploy/chart -f deploy/envs/staging/values.yaml ... | kubeconform -strict
kyverno test deploy/policies/tests
kyverno apply deploy/policies/workload-baseline.yaml --resource rendered.yaml
`}</CodeBlock>

      <SectionHeading id="workload">Hardening cho workload</SectionHeading>
      <ul>
        <li>Image distroless, chạy non-root, <code>readOnlyRootFilesystem: true</code>, <code>allowPrivilegeEscalation: false</code>, <code>capabilities.drop: [ALL]</code>, seccomp <code>RuntimeDefault</code>.</li>
        <li><code>automountServiceAccountToken: false</code> — Pod không cần nói chuyện với API server.</li>
        <li><strong>NetworkPolicy</strong>: ingress chỉ vào port 8080; port metrics 8081 chỉ mở cho namespace <code>monitoring</code>; egress chỉ DNS.</li>
        <li><strong>PDB</strong> (PodDisruptionBudget) giữ số Pod tối thiểu khi node bảo trì; <strong>HPA</strong> tự scale theo CPU.</li>
        <li>Requests/limits và readiness/liveness probe là bắt buộc (do policy kiểm).</li>
      </ul>

      <SectionHeading id="sealed-secrets">Secret trong Git: Sealed Secrets</SectionHeading>
      <p>
        GitOps cần mọi thứ ở trong Git, nhưng secret thì không được nằm ở dạng đọc được. <strong>Sealed Secrets</strong>:
        controller trong cluster giữ khoá riêng; ai cũng mã hoá được bằng khoá công khai, chỉ controller giải mã được.
      </p>
      <CodeBlock>{`
printf 's3cr3t' | make seal ENV=staging   # -> AgB...

# deploy/envs/staging/values.yaml
sealedSecrets:
  GREETING_API_TOKEN: AgB...
`}</CodeBlock>
      <ul>
        <li>Phạm vi <strong>strict</strong>: ciphertext chỉ giải mã được cho đúng tên + namespace. Copy giá trị staging sang production sẽ không chạy.</li>
        <li>Annotation <code>checksum/secrets</code> trên Pod template → đổi secret tự kích hoạt rollout mới.</li>
        <li><strong>Phải backup khoá riêng của controller</strong> (vào password manager/vault, không bao giờ vào Git). Mất cluster mà không có khoá → phải seal lại toàn bộ.</li>
      </ul>
      <DataTable
        head={["Phương án", "Khi nào chọn"]}
        rows={[
          ["Sealed Secrets", "Cluster độc lập, chưa có secret store"],
          ["External Secrets Operator + Vault / AWS / GCP Secret Manager", "Lên cloud, cần xoay vòng tự động, audit tập trung"],
          ["SOPS + age/KMS", "Muốn mã hoá ngay trong file; Argo CD cần thêm plugin"],
        ]}
      />
    </>
  ),
  quiz: [
    {
      q: "failurePolicy: Fail cho policy verify image nghĩa là?",
      options: ["Kyverno sập thì Pod vẫn tạo được", "Kyverno sập thì Pod workload mới không được tạo", "Policy chỉ ghi log"],
      answer: 1,
      explain: "Fail-closed: thà không chạy còn hơn chạy image chưa được kiểm.",
    },
    {
      q: "Vì sao chạy kyverno apply trong CI khi cluster đã có Kyverno?",
      options: ["Để vi phạm lộ ra ngay trong PR thay vì lúc deploy", "Vì cluster không tin được", "Không có lý do"],
      answer: 0,
      explain: "Shift-left: phát hiện lỗi càng sớm càng rẻ.",
    },
    {
      q: "Copy giá trị SealedSecret của staging sang production thì sao?",
      options: ["Chạy bình thường", "Không giải mã được (strict scope)"],
      answer: 1,
      explain: "Ciphertext gắn với tên + namespace (và cluster) cụ thể.",
    },
  ],
};

const canary: Lesson = {
  slug: "progressive-delivery-canary",
  title: "Progressive delivery: canary tự abort",
  summary: "Argo Rollouts canary + AnalysisTemplate đo Prometheus riêng pod canary, tự rollback trong khoảng một phút.",
  minutes: 14,
  goals: [
    "Hiểu vì sao “ready” chưa có nghĩa là “khoẻ”",
    "Cấu hình canary steps theo môi trường",
    "Viết AnalysisTemplate đo đúng pod canary",
  ],
  body: (
    <>
      <SectionHeading id="the-problem">Vấn đề của RollingUpdate</SectionHeading>
      <p>
        <code>Deployment</code> RollingUpdate thay pod cũ ngay khi pod mới <em>ready</em>. Nhưng ready chỉ nghĩa là
        process đã khởi động. Một bản trả 5xx cho 30% request vẫn có thể rollout xong 100% trước khi ai kịp nhận ra.
      </p>

      <SectionHeading id="rollout">Rollout canary</SectionHeading>
      <DataTable
        head={["Môi trường", "Steps"]}
        rows={[
          ["Staging", "50% → chờ 1 phút → 100%"],
          ["Production", "20% → chờ 2 phút → 50% → chờ 2 phút → 100%"],
        ]}
      />
      <CodeBlock title="deploy/envs/production/values.yaml">{`
replicas: 3
autoscaling: { enabled: true, minReplicas: 3, maxReplicas: 6 }
canary:
  steps:
    - setWeight: 20
    - pause: { duration: 2m }
    - setWeight: 50
    - pause: { duration: 2m }
`}</CodeBlock>

      <SectionHeading id="analysis">Phân tích tự động</SectionHeading>
      <p>
        <strong>Background analysis</strong> chạy suốt rollout: cứ 30 giây hỏi Prometheus tỉ lệ request không phải 5xx{" "}
        <em>của riêng các pod canary</em> (nhận diện qua label <code>rollouts-pod-template-hash</code>, được PodMonitor
        copy vào mọi series).
      </p>
      <CodeBlock title="AnalysisTemplate">{`
apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
spec:
  args:
    - name: canary-hash
  metrics:
    - name: success-rate
      interval: 30s
      initialDelay: 30s
      failureLimit: 1              # một lần dưới ngưỡng là abort
      # Không có traffic = chưa có bằng chứng, KHÔNG phải thất bại
      successCondition: "len(result) == 0 || isNaN(result[0]) || result[0] >= 0.99"
      provider:
        prometheus:
          query: |
            sum(rate(http_server_requests_seconds_count{rollouts_pod_template_hash="{{args.canary-hash}}", uri=~"/api/.+", status!~"5.."}[1m]))
            /
            sum(rate(http_server_requests_seconds_count{rollouts_pod_template_hash="{{args.canary-hash}}", uri=~"/api/.+"}[1m]))
`}</CodeBlock>
      <p>Dưới 99% → Rollout <strong>tự abort</strong>: scale canary về 0, toàn bộ traffic quay lại bản stable. Không cần người trực.</p>

      <SectionHeading id="hands-on">Thực hành: cố tình làm hỏng</SectionHeading>
      <CodeBlock>{`
make load ENV=staging     # tạo traffic để analysis có dữ liệu

# deploy/envs/staging/values.yaml
env:
  APP_CHAOS_ERROR_RATE: "0.5"   # 50% request trả 500
# commit + push -> ~1 phút sau AnalysisRun fail, Rollout Degraded,
# bản cũ vẫn phục vụ 100% traffic
`}</CodeBlock>
      <PitfallCallout title="Sau khi abort">
        Git vẫn trỏ tới digest lỗi, nên Argo CD báo <code>Degraded</code> cho tới khi có commit sửa (
        <code>git revert</code> hoặc bản fix). Đúng thiết kế: trạng thái mong muốn trong Git đang sai, và con người phải
        quyết định sửa nó.
      </PitfallCallout>

      <SectionHeading id="comparison">Canary, blue/green, Flagger</SectionHeading>
      <DataTable
        head={["Chiến lược", "Ưu", "Nhược"]}
        rows={[
          ["Canary theo replica (repo mẫu)", "Đơn giản, không cần ingress", "20% chỉ xấp xỉ (1/5 số pod)"],
          ["Canary + traffic router", "Chia đúng 5% traffic", "Cần ingress / Gateway API / mesh"],
          ["Blue/green", "Rollback tức thì", "Tốn gấp đôi tài nguyên"],
          ["Flagger", "Ý tưởng tương tự", "Gắn với mesh/ingress, tạo thêm Deployment primary"],
        ]}
      />
    </>
  ),
  quiz: [
    {
      q: "Kết quả Prometheus rỗng (chưa có traffic) nên được tính là?",
      options: ["Thất bại", "Chưa có bằng chứng — không abort"],
      answer: 1,
      explain: "Nếu tính rỗng là thất bại, mọi rollout lúc vắng traffic đều bị abort oan.",
    },
    {
      q: "Canary bị abort xong, việc tiếp theo là gì?",
      options: ["kubectl rollout undo", "Sửa Git: revert hoặc đẩy bản fix", "Xoá Rollout"],
      answer: 1,
      explain: "Git vẫn khai báo digest lỗi; trong GitOps luôn sửa ở Git.",
    },
  ],
};

const sre: Lesson = {
  slug: "observability-slo",
  title: "Quan sát hệ thống: SLI, SLO, burn-rate",
  summary: "Đo cái người dùng thật sự cảm nhận, error budget, alert multi-window burn-rate và runbook cho từng alert.",
  minutes: 12,
  goals: [
    "Định nghĩa SLI, SLO, error budget",
    "Hiểu alert burn-rate nhiều cửa sổ",
    "Viết runbook theo khung: chuyện gì, kiểm gì, làm gì",
  ],
  body: (
    <>
      <SectionHeading id="concepts">SLI, SLO, error budget</SectionHeading>
      <DataTable
        head={["Khái niệm", "Trong repo mẫu"]}
        rows={[
          ["SLI — chỉ số đo", <span key="1">Tỉ lệ request <code>/api/**</code> trả 5xx (probe và actuator không tính)</span>],
          ["SLO — mục tiêu", "99.9% thành công trong 30 ngày"],
          ["Error budget", "0.1% ≈ 43 phút lỗi toàn phần mỗi tháng"],
        ]}
      />
      <p>Error budget biến tranh cãi “ra tính năng hay lo ổn định” thành con số: còn budget thì cứ phát hành; cạn budget thì ưu tiên độ tin cậy.</p>

      <SectionHeading id="burn-rate">Alert theo burn rate</SectionHeading>
      <p>Thay vì “5xx &gt; 1% trong 5 phút” (nhiều báo động giả, bỏ sót lỗi âm ỉ), đo <strong>tốc độ đốt budget</strong>:</p>
      <DataTable
        head={["Alert", "Ngưỡng", "Cửa sổ", "Hết budget sau", "Mức độ"]}
        rows={[
          ["BurnFast", "14.4× (1.44% lỗi)", "1h và 5m", "≈ 2 ngày", "page — xử lý ngay"],
          ["BurnSlow", "6× (0.6% lỗi)", "6h và 30m", "≈ 5 ngày", "ticket — giờ hành chính"],
        ]}
      />
      <p>
        <strong>Cửa sổ dài</strong> chứng minh mức tiêu hao là đáng kể. <strong>Cửa sổ ngắn</strong> chứng minh lỗi vẫn
        đang diễn ra, nên alert tự tắt nhanh khi đã khắc phục.
      </p>

      <SectionHeading id="runbook">Runbook</SectionHeading>
      <p>Mỗi alert có <code>runbook_url</code> trỏ tới một mục, và mỗi mục trả lời ba câu:</p>
      <ol>
        <li><strong>Chuyện gì đang xảy ra?</strong> (ý nghĩa alert, mức độ)</li>
        <li><strong>Kiểm tra gì?</strong> (lệnh cụ thể)</li>
        <li><strong>Làm gì?</strong> (rollback trước, điều tra sau)</li>
      </ol>
      <CodeBlock title="Ví dụ: BurnFast">{`
# 1. Có release mới không?
kubectl -n app-<env> get rollout demo-service
kubectl -n app-<env> get analysisrun --sort-by=.metadata.creationTimestamp
git log -3 --oneline -- deploy/envs/<env>/image.yaml

# 2. Lỗi ở endpoint nào, mã gì? (PromQL)
sum by (uri, status) (rate(http_server_requests_seconds_count{namespace="app-<env>", status=~"5.."}[5m]))

# 3. Log lỗi gần nhất (JSON ECS -> lọc theo level)
kubectl -n app-<env> logs -l app.kubernetes.io/name=demo-service --since=15m | grep '"level":"ERROR"'
`}</CodeBlock>
      <TipCallout>Lỗi xuất hiện ngay sau một release → <strong>rollback trước, điều tra sau</strong>.</TipCallout>

      <SectionHeading id="stack">Stack quan sát</SectionHeading>
      <ul>
        <li><strong>kube-prometheus-stack</strong>: Prometheus, Alertmanager, Grafana; PodMonitor + PrometheusRule nằm trong Helm chart của app.</li>
        <li><strong>Log JSON chuẩn ECS</strong>: đưa thẳng vào Loki/Elasticsearch, không cần parser.</li>
        <li>Chưa làm (có chủ đích): Loki, Tempo/OpenTelemetry traces — tốn RAM, thêm khi cần.</li>
      </ul>
    </>
  ),
  quiz: [
    {
      q: "SLO 99.9% / 30 ngày cho error budget khoảng bao nhiêu?",
      options: ["~4 phút", "~43 phút", "~7 giờ"],
      answer: 1,
      explain: "0.1% × 30 ngày × 24h × 60 phút ≈ 43 phút.",
    },
    {
      q: "Vì sao alert burn-rate dùng cả cửa sổ dài và ngắn?",
      options: [
        "Dài: tiêu hao đáng kể; ngắn: lỗi vẫn đang diễn ra",
        "Để Prometheus đỡ tải",
        "Bắt buộc theo Kubernetes",
      ],
      answer: 0,
      explain: "Kết hợp cả hai giảm báo động giả và giúp alert tự tắt nhanh sau khi sửa.",
    },
  ],
};

export const kubernetesGitops = { title: "Phần 4 · Kubernetes & GitOps", lessons: [gitops, hardening, canary, sre] };
