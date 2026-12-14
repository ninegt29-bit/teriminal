"use client";

import { useEffect, useState } from "react";
import type { QuantumReadinessResponse } from "@/lib/quantTypes";

function isQuantumReadinessResponse(value: unknown): value is QuantumReadinessResponse {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Record<string, unknown>;
  const standards: unknown[] = Array.isArray(record.standards) ? record.standards : [];
  const factors: unknown[] = Array.isArray(record.factors) ? record.factors : [];
  const release = typeof record.release === "object" && record.release !== null
    ? record.release as Record<string, unknown>
    : null;
  return standards.length === 3 && standards.every((item: unknown) =>
    typeof item === "object" && item !== null &&
    "id" in item && ["FIPS 203", "FIPS 204", "FIPS 205"].includes(String(item.id)) &&
    "name" in item && typeof item.name === "string" &&
    "purpose" in item && typeof item.purpose === "string",
  ) &&
    factors.length === 4 && factors.every((item: unknown) =>
      typeof item === "object" && item !== null &&
      "key" in item && [
        "signatureAlgo",
        "nistMigration",
        "ledgerPubkeyExposure",
        "custodyDependency",
      ].includes(String(item.key)) &&
      "weightPercent" in item && typeof item.weightPercent === "number" &&
      "score" in item && (typeof item.score === "number" || item.score === null) &&
      "status" in item && item.status === "NOT_ASSESSED" &&
      "evidence" in item && typeof item.evidence === "string",
    ) &&
    release !== null &&
    ["GITHUB_PUBLIC_API", "STATIC_AUDIT_ONLY", "GITHUB_PUBLIC_API_UNAVAILABLE"].includes(String(release.source)) &&
    ["PUBLISHED", "NO_RELEASE", "RATE_LIMITED", "UNAVAILABLE"].includes(String(release.status)) &&
    (typeof release.tagName === "string" || release.tagName === null) &&
    (typeof release.publishedAt === "string" || release.publishedAt === null) &&
    (typeof release.url === "string" || release.url === null) &&
    (typeof record.weightedScore === "number" || record.weightedScore === null) &&
    (!("notice" in record) || typeof record.notice === "string");
}

export default function QuantumReadinessView() {
  const [audit, setAudit] = useState<QuantumReadinessResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/quant/quantum-readiness", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Quantum readiness request failed (${response.status}).`);
        const payload: unknown = await response.json();
        if (!isQuantumReadinessResponse(payload)) {
          throw new Error("Quantum readiness response was invalid.");
        }
        setAudit(payload);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof Error && requestError.name === "AbortError") return;
        setError(requestError instanceof Error ? requestError.message : "Audit data unavailable.");
      });
    return () => controller.abort();
  }, []);

  return (
    <div className="custom-scrollbar absolute inset-x-0 bottom-[42px] top-20 overflow-y-auto bg-black px-3 pb-20 pt-4 md:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-4 border-b border-[#1F1F1F] pb-3">
          <p className="font-mono text-[8px] tracking-[0.16em] text-violet-300">POST-QUANTUM CRYPTOGRAPHY // READINESS REVIEW</p>
          <h1 className="mt-1 text-[16px] font-medium text-slate-100">QUANTUM READINESS</h1>
          <p className="mt-1 max-w-3xl font-mono text-[8px] leading-relaxed text-slate-500">
            A transparent audit checklist; unverified implementation details are not scored.
          </p>
        </header>

        {error && <p role="alert" className="mb-3 border border-rose-400/20 px-3 py-2 font-mono text-[9px] text-rose-200">{error}</p>}
        {audit ? (
          <>
            <section className="grid gap-2 md:grid-cols-3">
              {audit.standards.map((standard) => (
                <article key={standard.id} className="border border-[#1F1F1F] bg-[#050505] p-3">
                  <p className="font-mono text-[10px] text-violet-200">{standard.id}</p>
                  <h2 className="mt-2 text-[10px] leading-relaxed text-slate-200">{standard.name}</h2>
                  <p className="mt-2 font-mono text-[8px] text-slate-500">{standard.purpose}</p>
                </article>
              ))}
            </section>

            <section className="mt-3 border border-[#1F1F1F] bg-[#050505]">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F1F1F] px-3 py-2">
                <h2 className="font-mono text-[9px] tracking-[0.12em] text-slate-200">WEIGHTED AUDIT PROFILE</h2>
                <span className="font-mono text-[9px] text-amber-200">
                  SCORE {audit.weightedScore === null ? "NOT ASSESSED" : audit.weightedScore.toFixed(1)}
                </span>
              </header>
              <div className="divide-y divide-[#1F1F1F]">
                {audit.factors.map((factor) => (
                  <article key={factor.key} className="grid gap-1 px-3 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-4">
                    <div>
                      <h3 className="font-mono text-[9px] text-slate-200">{factor.key}</h3>
                      <p className="mt-1 font-mono text-[8px] leading-relaxed text-slate-500">{factor.evidence}</p>
                    </div>
                    <span className="font-mono text-[8px] text-slate-400">WEIGHT {factor.weightPercent}%</span>
                    <span className="font-mono text-[8px] text-amber-200">{factor.status}</span>
                  </article>
                ))}
              </div>
            </section>

            <section className="mt-3 border border-[#1F1F1F] bg-[#050505] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-[8px] tracking-[0.12em] text-slate-500">REPOSITORY RELEASE STATUS</p>
                  <h2 className="mt-1 font-mono text-[10px] text-slate-200">{audit.release.tagName ?? audit.release.status}</h2>
                </div>
                <span className="font-mono text-[8px] text-sky-200">{audit.release.source}</span>
              </div>
              {audit.release.publishedAt && <p className="mt-2 font-mono text-[8px] text-slate-500">PUBLISHED {audit.release.publishedAt}</p>}
              {audit.release.url && <a className="mt-2 inline-block font-mono text-[8px] text-sky-300 underline" href={audit.release.url} target="_blank" rel="noreferrer">OPEN PUBLIC RELEASE</a>}
              {audit.notice && <p className="mt-2 font-mono text-[8px] text-amber-200">{audit.notice}</p>}
            </section>
          </>
        ) : !error ? (
          <p className="font-mono text-[9px] text-slate-500">LOADING AUDIT PROFILE…</p>
        ) : null}
      </div>
    </div>
  );
}
