"use client";

import { useEffect, useState } from "react";
import { Activity, ArrowUpRight, ChevronRight, X } from "lucide-react";
import type { CountryProfile, NewsItem } from "@/types/intelligence";

type Props = {
  profile: CountryProfile | null;
  items: NewsItem[];
  selectedBrief: NewsItem | null;
  source: string;
  degraded: boolean;
  notice?: string;
  profileNotice?: string;
  onSelectBrief: (item: NewsItem) => void;
  onClose: () => void;
  layout?: "drawer" | "terminal";
};

const riskTone: Record<CountryProfile["risk"], string> = {
  UNASSESSED: "text-slate-400 border-slate-500/30 bg-[#050505]",
  LOW: "text-emerald-300 border-emerald-400/30 bg-[#050505]",
  GUARDED: "text-sky-300 border-sky-400/30 bg-[#050505]",
  ELEVATED: "text-amber-300 border-amber-400/30 bg-[#050505]",
  HIGH: "text-rose-300 border-rose-400/30 bg-[#050505]",
};

function cleanSummaryText(value: string) {
  return value
    .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;|&#160;|&#xA0;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function IntelligenceDrawer({
  profile,
  items,
  selectedBrief,
  source,
  degraded,
  notice,
  profileNotice,
  onSelectBrief,
  onClose,
  layout = "drawer",
}: Props) {
  const [articleParagraphs, setArticleParagraphs] = useState<string[] | null>(null);
  const [articleLoading, setArticleLoading] = useState(false);
  const [articleError, setArticleError] = useState<string>();

  useEffect(() => {
    if (!selectedBrief?.url) {
      setArticleParagraphs(null);
      setArticleLoading(false);
      setArticleError(undefined);
      return;
    }
    const controller = new AbortController();
    setArticleParagraphs(null);
    setArticleLoading(true);
    setArticleError(undefined);
    const endpoint = new URL("/api/article", window.location.origin);
    endpoint.searchParams.set("url", selectedBrief.url);
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const data = (await response.json()) as {
          paragraphs?: string[];
          error?: string;
        };
        if (!response.ok) throw new Error(data.error ?? `Article request failed (${response.status}).`);
        if (!Array.isArray(data.paragraphs)) throw new Error("Article response did not contain paragraphs.");
        setArticleParagraphs(data.paragraphs);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setArticleError(error instanceof Error ? error.message : "Unable to load full article.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setArticleLoading(false);
      });
    return () => controller.abort();
  }, [selectedBrief?.id, selectedBrief?.url]);

  if (layout === "terminal") {
    return (
      <aside className="flex min-h-0 min-w-0 flex-col bg-black">
        <div className="border-b border-[#1F1F1F] px-4 py-3">
          <div className="font-mono text-[8px] tracking-[0.16em] text-sky-300">FULL ARTICLE READER</div>
          <h2 className="mt-1 text-[14px] font-medium text-slate-100">
            {selectedBrief?.headline ?? "SELECT A STORY TO READ"}
          </h2>
          {selectedBrief && (
            <div className="mt-1 font-mono text-[8px] text-slate-600">
              {selectedBrief.publishedAt} / {selectedBrief.source}
            </div>
          )}
        </div>
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {selectedBrief ? (
            <>
              {articleLoading && <p className="font-mono text-[9px] text-sky-300">RETRIEVING FULL ARTICLE…</p>}
              {articleError && <p className="mb-3 font-mono text-[9px] text-amber-300">FULL TEXT UNAVAILABLE: {articleError}</p>}
              <article className="max-w-3xl space-y-5 text-[14px] leading-[1.9] text-slate-300">
                {articleParagraphs?.length
                  ? articleParagraphs.map((paragraph, index) => <p key={`${index}-${paragraph.slice(0, 24)}`}>{cleanSummaryText(paragraph)}</p>)
                  : (
                    <section className="space-y-4 border border-[#1F1F1F] bg-[#050505] p-4">
                      <div>
                        <h3 className="font-mono text-[8px] tracking-[0.12em] text-slate-500">INTELLIGENCE SUMMARY</h3>
                        <p className="mt-2 text-[13px] leading-[1.8] text-slate-300">
                          {cleanSummaryText((selectedBrief.article || selectedBrief.summary).replace(/^RSS excerpt:\s*/i, "")) || "No public article text or feed summary was provided."}
                        </p>
                      </div>
                      <dl className="grid gap-3 border-t border-[#1F1F1F] pt-3 sm:grid-cols-2">
                        <div>
                          <dt className="font-mono text-[8px] tracking-[0.1em] text-slate-600">SOURCE</dt>
                          <dd className="mt-1 text-[10px] text-slate-300">{selectedBrief.source}</dd>
                        </div>
                        <div>
                          <dt className="font-mono text-[8px] tracking-[0.1em] text-slate-600">MARKET SENTIMENT</dt>
                          <dd className={`mt-1 text-[10px] ${selectedBrief.sentiment === "NEGATIVE" ? "text-rose-300" : selectedBrief.sentiment === "POSITIVE" ? "text-emerald-300" : "text-slate-300"}`}>
                            {selectedBrief.sentiment ?? "NEUTRAL"}
                          </dd>
                        </div>
                      </dl>
                      <div className="border-t border-[#1F1F1F] pt-3">
                        <h3 className="font-mono text-[8px] tracking-[0.12em] text-slate-500">AFFECTED ASSETS</h3>
                        {selectedBrief.impactAssets?.length ? (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {selectedBrief.impactAssets.map((asset) => (
                              <span key={asset} className="border border-sky-400/20 px-2 py-1 font-mono text-[8px] text-sky-200">{asset}</span>
                            ))}
                          </div>
                        ) : <p className="mt-1 text-[10px] text-slate-500">No direct asset mapping available.</p>}
                      </div>
                      <div className="border-t border-[#1F1F1F] pt-3">
                        <h3 className="font-mono text-[8px] tracking-[0.12em] text-slate-500">MACRO IMPACT ANALYSIS</h3>
                        <ul className="mt-2 list-disc space-y-2 pl-4 text-[11px] leading-[1.7] text-slate-300">
                          {selectedBrief.impact
                            .split(/(?:;\s*|\.\s+)/)
                            .map((point) => point.trim())
                            .filter(Boolean)
                            .map((point, index) => <li key={`${index}-${point.slice(0, 24)}`}>{cleanSummaryText(point)}</li>)}
                          {selectedBrief.impact.trim().length === 0 && <li>Impact assessment is not available for this story.</li>}
                        </ul>
                      </div>
                    </section>
                  )}
              </article>
              {Boolean(selectedBrief.relatedSources?.length) && (
                <section className="mt-6 max-w-3xl border-t border-[#1F1F1F] pt-3">
                  <h3 className="mb-2 font-mono text-[8px] tracking-[0.12em] text-slate-500">RELATED SOURCES</h3>
                  {selectedBrief.relatedSources?.map((related, index) => (
                    <a key={`${related.source}-${related.url ?? index}`} href={related.url} target="_blank" rel="noreferrer" className="block border-b border-[#1F1F1F] py-2 text-[10px] text-slate-300 hover:text-white">
                      <span className="font-mono text-sky-300">{related.source}</span> / {related.headline}
                    </a>
                  ))}
                </section>
              )}
              {selectedBrief.url && (
                <a href={selectedBrief.url} target="_blank" rel="noreferrer" className="mt-5 inline-flex items-center gap-1.5 font-mono text-[9px] tracking-[0.1em] text-sky-300 hover:text-sky-100">
                  OPEN SOURCE ARTICLE <ArrowUpRight size={11} />
                </a>
              )}
            </>
          ) : (
            <p className="font-mono text-[9px] text-slate-600">SELECT A NEWS STORY TO LOAD ITS ARTICLE ON DEMAND.</p>
          )}
        </div>
      </aside>
    );
  }

  if (!profile) return null;
  const isReferenceProfile = profile.source?.includes("LOCAL REFERENCE") ?? false;
  const isProfileGap = profile.source === "PROFILE DATA GAP";
  const profileStatus = profile.region === "GLOBAL"
    ? "GLOBAL SIGNAL"
    : isReferenceProfile
      ? "OFFLINE REFERENCE"
    : isProfileGap
      ? "DATA GAP"
    : profileNotice
      ? "PROFILE DEGRADED"
      : profile.region === "LOADING"
        ? "LOADING PROFILE"
        : "● PROFILE LIVE";
  const profileStatusTone = profile.region === "GLOBAL"
    ? "border-slate-500/30 bg-[#050505] text-slate-400"
    : isReferenceProfile
      ? "border-sky-400/30 bg-[#050505] text-sky-300"
    : isProfileGap
      ? "border-amber-400/30 bg-[#050505] text-amber-300"
    : profileNotice
      ? "border-amber-400/30 bg-[#050505] text-amber-300"
      : profile.region === "LOADING"
        ? "border-sky-400/30 bg-[#050505] text-sky-300"
        : "border-emerald-400/30 bg-[#050505] text-emerald-300";

  return (
    <aside className="hud-panel absolute bottom-[50px] right-3 top-[62px] z-20 flex w-[min(390px,calc(100vw-24px))] flex-col md:bottom-[52px] md:right-5 md:top-[68px] md:w-[370px]">
      <div className="flex items-start justify-between border-b border-[#1F1F1F] px-3 py-2.5">
        <div>
          <div className="font-mono text-[8px] tracking-[0.18em] text-sky-400">
            {profile.region === "GLOBAL" ? "GLOBAL SIGNAL" : profile.source ?? "COUNTRY PROFILE"}
            <span className="text-slate-600">{" // "}</span>
            {profile.iso3}
          </div>
          <h2 className="mt-1 text-[17px] font-medium tracking-tight text-slate-100">
            {profile.name}
          </h2>
        </div>
        <button
          onClick={onClose}
          aria-label="Close country intelligence"
          className="grid h-7 w-7 place-items-center border border-[#1F1F1F] text-slate-400 transition hover:border-neutral-700 hover:text-white"
        >
          <X size={14} />
        </button>
      </div>

      <div className="custom-scrollbar flex-1 overflow-y-auto">
        <section className="border-b border-[#1F1F1F] px-3 py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[8px] tracking-[0.15em] text-slate-500">
              COUNTRY PROFILE // {profile.source ?? "SOURCE METADATA"}
            </span>
            <div className="flex items-center gap-1">
              <span className={`border px-1.5 py-0.5 font-mono text-[7px] tracking-[0.08em] ${profileStatusTone}`}>
                {profileStatus}
              </span>
              <span className={`border px-1.5 py-0.5 font-mono text-[7px] tracking-[0.08em] ${riskTone[profile.risk]}`}>
                RISK {profile.risk}
              </span>
            </div>
          </div>
          <p className="mt-2 text-[10px] leading-[1.65] text-slate-400">
            {profile.summary}
          </p>
          <div className="mt-2 grid grid-cols-2 gap-px border border-[#1F1F1F] bg-[#1F1F1F]">
            {[
              ["REGION", profile.region],
              ["CAPITAL", profile.capital],
              ["POPULATION", profile.population],
              ["NOMINAL GDP", profile.gdp],
            ].map(([label, value]) => (
              <div key={label} className="bg-[#050505] px-2.5 py-2">
                <div className="font-mono text-[8px] tracking-[0.12em] text-slate-600">{label}</div>
                <div className="mt-0.5 text-[10px] text-slate-200">{value}</div>
              </div>
            ))}
          </div>
        </section>

        {profileNotice && (
          <div className="border-b border-amber-400/20 bg-[#050505] px-3 py-1.5 font-mono text-[8px] leading-relaxed text-amber-200/80">
            Country profile provider: {profileNotice}
          </div>
        )}
        {notice && (
          <div className="border-b border-amber-400/20 bg-[#050505] px-3 py-1.5 font-mono text-[8px] leading-relaxed text-amber-200/80">
            {notice}
          </div>
        )}

        {selectedBrief ? (
          <article className="border-b border-[#1F1F1F] px-3 py-3">
            <div className="mb-2 flex items-center gap-1.5 font-mono text-[8px] tracking-[0.13em] text-sky-300">
              <Activity size={11} />
              INTELLIGENCE BRIEF <span className="text-slate-700">/</span> {selectedBrief.category}
            </div>
            <h3 className="text-[13px] font-medium leading-[1.55] text-slate-100">
              {selectedBrief.headline}
            </h3>
            <div className="mt-2 font-mono text-[8px] tracking-[0.08em] text-slate-600">
              {selectedBrief.publishedAt} <span className="px-1.5">/</span> SOURCE: {selectedBrief.source}
            </div>
            <div className="mt-4 space-y-4 text-[12px] leading-[1.9] text-slate-300">
              {articleLoading && (
                <p className="font-mono text-[8px] text-sky-300">RETRIEVING FULL ARTICLE…</p>
              )}
              {articleError && (
                <p className="font-mono text-[8px] text-amber-300">
                  FULL TEXT UNAVAILABLE: {articleError}
                </p>
              )}
              {articleParagraphs && articleParagraphs.length > 0
                ? articleParagraphs.map((paragraph, index) => <p key={`${index}-${paragraph.slice(0, 24)}`}>{cleanSummaryText(paragraph)}</p>)
                : <p>{cleanSummaryText((selectedBrief.article || selectedBrief.summary).replace(/^RSS excerpt:\s*/i, ""))}</p>}
              {articleParagraphs?.length === 0 && (
                <p className="font-mono text-[8px] text-amber-300">
                  NO PUBLIC ARTICLE TEXT FOUND; THE SOURCE MAY REQUIRE A SUBSCRIPTION.
                </p>
              )}
            </div>
            {Boolean(selectedBrief.impactAssets?.length) && (
              <div className="mt-2 flex flex-wrap gap-1">
                {selectedBrief.impactAssets?.map((asset) => (
                  <span key={asset} className="border border-sky-400/20 bg-[#050505] px-1.5 py-0.5 font-mono text-[7px] text-sky-200">
                    {asset}
                  </span>
                ))}
              </div>
            )}
            {Boolean(selectedBrief.relatedSources?.length) && (
              <div className="mt-3 border-t border-[#1F1F1F] pt-2">
                <div className="mb-1.5 font-mono text-[8px] tracking-[0.1em] text-slate-500">
                  RELATED SOURCES <span className="text-slate-700">/</span> {selectedBrief.relatedCount ?? 0}
                </div>
                <div className="space-y-1.5">
                  {selectedBrief.relatedSources?.map((related, index) => (
                    <div key={`${related.source}-${related.url ?? index}`} className="text-[9px] leading-[1.5] text-slate-400">
                      <span className="font-mono text-[8px] text-sky-300">{related.source}</span>
                      <span className="text-slate-600"> / </span>
                      {related.url ? (
                        <a href={related.url} target="_blank" rel="noreferrer" className="hover:text-white">
                          {related.headline}
                        </a>
                      ) : related.headline}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-3 border-l border-amber-400/50 bg-[#050505] px-3 py-2.5">
              <div className="font-mono text-[8px] tracking-[0.12em] text-amber-300">
                IMPACT ASSESSMENT
              </div>
              <p className="mt-1.5 text-[10px] leading-[1.7] text-slate-300">
                {selectedBrief.impact}
              </p>
            </div>
            {selectedBrief.url && (
              <a
                href={selectedBrief.url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 font-mono text-[8px] tracking-[0.1em] text-sky-300 hover:text-sky-100"
              >
                OPEN SOURCE ARTICLE <ArrowUpRight size={11} />
              </a>
            )}
          </article>
        ) : (
          <section className="border-b border-[#1F1F1F] px-3 py-3">
            <div className="mb-2 font-mono text-[8px] tracking-[0.13em] text-slate-500">
              COUNTRY PROFILE
            </div>
            <p className="text-[10px] leading-[1.75] text-slate-400">
              Select an intelligence signal to open the full assessment and impact analysis.
            </p>
          </section>
        )}

        <section className="px-2.5 py-2.5">
          <div className="mb-2 flex items-center justify-between">
            <div className="font-mono text-[8px] tracking-[0.15em] text-slate-500">
              LATEST SIGNALS <span className="text-slate-700">/</span> {items.length.toString().padStart(2, "0")}
            </div>
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                degraded ? "bg-amber-400" : "bg-emerald-400"
              }`}
            />
          </div>
          <div className="space-y-1">
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => onSelectBrief(item)}
                className="group flex w-full items-start gap-2 border border-transparent px-2 py-2 text-left hover:border-[#1F1F1F] hover:bg-[#050505]"
              >
                <ChevronRight size={12} className="mt-0.5 shrink-0 text-slate-600 group-hover:text-sky-400" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] leading-[1.5] text-slate-300 group-hover:text-white">
                    {item.headline}
                  </span>
                  <span className="mt-1 block font-mono text-[8px] text-slate-600">
                    {item.publishedAt} <span className="px-1">/</span> {item.category}
                  </span>
                </span>
              </button>
            ))}
            {items.length === 0 && (
              <p className="font-mono text-[8px] text-slate-600">
                NO LIVE COUNTRY STORIES AVAILABLE
              </p>
            )}
          </div>
        </section>
      </div>
      <div className="flex items-center justify-between border-t border-[#1F1F1F] px-3 py-2 font-mono text-[8px] tracking-[0.08em] text-slate-600">
        <span>{source}</span>
        <span>ISO {profile.iso2}</span>
      </div>
    </aside>
  );
}
