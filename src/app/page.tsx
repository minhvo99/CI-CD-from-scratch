import Link from "next/link";
import { PipelineFlow } from "@/components/content-blocks";
import { lessons, parts } from "@/lib/lessons";

const totalMinutes = lessons.reduce((s, l) => s + l.minutes, 0);
const hours = new Intl.NumberFormat("vi", { maximumFractionDigits: 1 }).format(totalMinutes / 60);

export default function Home() {
  return (
    <div className="home">
      <section className="hero">
        <p className="eyebrow">Khoá học miễn phí · Tiếng Việt</p>
        <h1>CI/CD & DevOps từ con số 0</h1>
        <p className="lede">
          Đi từ workflow GitHub Actions đầu tiên tới một luồng phát hành chuẩn doanh nghiệp: quét bảo mật, ký image, SLSA,
          GitOps với Argo CD, canary tự rollback và SLO. Mọi kiến thức được tổng hợp từ hai repo chạy thật, kèm config
          minh hoạ và câu hỏi kiểm tra cuối mỗi bài.
        </p>
        <div className="hero-cta">
          <Link href={`/lessons/${lessons[0].slug}/`} className="btn">
            Bắt đầu bài 1
          </Link>
          <span className="muted">
            <span className="num">{lessons.length}</span> bài · khoảng{" "}
            <span className="num">{hours}</span> giờ đọc
          </span>
        </div>
      </section>

      <section aria-labelledby="toan-canh">
        <h2 id="pipeline-overview">Toàn cảnh pipeline bạn sẽ hiểu</h2>
        <PipelineFlow
          label="Pipeline đầy đủ từ commit tới production"
          steps={[
            { name: "Commit", note: "PR + review" },
            { name: "Test & scan", note: "SAST · SCA · IaC" },
            { name: "Build 1 lần", note: "image.tar" },
            { name: "e2e", note: "kind cluster" },
            { name: "Ký + SLSA + SBOM", note: "keyless" },
            { name: "Git ghi digest", note: "image.yaml" },
            { name: "Argo CD", note: "pull" },
            { name: "Kyverno", note: "verify chữ ký" },
            { name: "Canary", note: "Prometheus" },
            { name: "Production", note: "qua PR" },
          ]}
        />
      </section>

      <section aria-labelledby="nguon">
        <h2 id="source-repos">Hai repo nguồn</h2>
        <div className="cards">
          <a className="card" href="https://github.com/taovietducofficial/CI-CD-Beginner">
            <strong translate="no">CI-CD-Beginner</strong>
            <span>
              Template CI/CD cho Node.js/TypeScript → Docker → GHCR: quality gate, CodeQL, Trivy, multi-arch, cosign,
              release-please, approval gate.
            </span>
          </a>
          <a className="card" href="https://github.com/taovietducofficial/CI-CD-Kubernetes-GitOps">
            <strong translate="no">CI-CD-Kubernetes-GitOps</strong>
            <span>
              Luồng phát hành đầy đủ trên Kubernetes: build một lần, ký keyless, Argo CD, Kyverno, Argo Rollouts canary,
              SLO burn-rate, Sealed Secrets — chạy được trên laptop.
            </span>
          </a>
        </div>
      </section>

      <section aria-labelledby="lo-trinh">
        <h2 id="roadmap">Lộ trình</h2>
        {parts.map((part) => (
          <div key={part.title} className="roadmap-part">
            <h3>{part.title}</h3>
            <ol className="roadmap">
              {part.lessons.map((l) => {
                const n = lessons.indexOf(l) + 1;
                return (
                  <li key={l.slug}>
                    <Link href={`/lessons/${l.slug}/`}>
                      <span className="roadmap-num num" aria-hidden="true">
                        {String(n).padStart(2, "0")}
                      </span>
                      <span className="roadmap-body">
                        <strong>{l.title}</strong>
                        <span>{l.summary}</span>
                      </span>
                      <span className="roadmap-min muted">
                        <span className="num">{l.minutes}</span>&nbsp;phút
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </section>
    </div>
  );
}
