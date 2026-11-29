import type { Metadata } from "next";
import ReportCard from "@/components/ReportCard";
import { getAll } from "@/lib/content";

export const metadata: Metadata = { title: "리포트" };

export default function ReportsPage() {
  const reports = getAll("reports");
  return (
    <div className="container-page py-20">
      <p className="eyebrow mb-2">데이터</p>
      <h1 className="mb-4 font-display text-3xl font-bold text-primary sm:text-4xl">리포트</h1>
      <p className="mb-12 max-w-xl text-ink-sub">
        성과를 읽는 기준과 계산 예시를 정리합니다. 실측 결과는 고객사 동의를 받은 뒤 기간·조건과 함께 공개합니다.
      </p>
      {reports.length === 0 ? (
        <p className="text-sm text-ink-muted">아직 공개된 리포트가 없습니다.</p>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2">
          {reports.map((r) => (
            <ReportCard key={r.slug} report={r} />
          ))}
        </div>
      )}
    </div>
  );
}
