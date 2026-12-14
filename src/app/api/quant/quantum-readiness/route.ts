import { NextResponse } from "next/server";
import type { QuantumReadinessResponse } from "@/lib/quantTypes";

export const dynamic = "force-dynamic";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

const standards: QuantumReadinessResponse["standards"] = [
  {
    id: "FIPS 203",
    name: "Module-Lattice-Based Key-Encapsulation Mechanism Standard (ML-KEM)",
    purpose: "Post-quantum key establishment.",
  },
  {
    id: "FIPS 204",
    name: "Module-Lattice-Based Digital Signature Standard (ML-DSA)",
    purpose: "Post-quantum digital signatures.",
  },
  {
    id: "FIPS 205",
    name: "Stateless Hash-Based Digital Signature Standard (SLH-DSA)",
    purpose: "Stateless hash-based post-quantum digital signatures.",
  },
];

const factors: QuantumReadinessResponse["factors"] = [
  {
    key: "signatureAlgo",
    weightPercent: 35,
    score: null,
    status: "NOT_ASSESSED",
    evidence: "Cryptographic signature algorithms have not been independently inventoried.",
  },
  {
    key: "nistMigration",
    weightPercent: 30,
    score: null,
    status: "NOT_ASSESSED",
    evidence: "No verified migration plan or implementation evidence is available.",
  },
  {
    key: "ledgerPubkeyExposure",
    weightPercent: 20,
    score: null,
    status: "NOT_ASSESSED",
    evidence: "Ledger public-key exposure has not been assessed for this application.",
  },
  {
    key: "custodyDependency",
    weightPercent: 15,
    score: null,
    status: "NOT_ASSESSED",
    evidence: "Custody and signing-provider dependencies have not been assessed.",
  },
];

function weightedScore(): number | null {
  let total = 0;
  for (const factor of factors) {
    if (factor.score === null) return null;
    total += factor.score * factor.weightPercent / 100;
  }
  return total;
}

function baseResponse(): Omit<QuantumReadinessResponse, "release"> {
  return { standards, factors, weightedScore: weightedScore() };
}

export async function GET() {
  try {
    const response = await fetch(
      "https://api.github.com/repos/ninegt29-bit/teriminal/releases/latest",
      {
        cache: "no-store",
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "Aether-Terminal-Quantum-Readiness",
        },
        signal: AbortSignal.timeout(3_000),
      },
    );
    if (response.status === 403 || response.status === 429) {
      const result: QuantumReadinessResponse = {
        ...baseResponse(),
        release: {
          source: "STATIC_AUDIT_ONLY",
          status: "RATE_LIMITED",
          tagName: null,
          publishedAt: null,
          url: null,
        },
        notice: "GitHub API rate limit reached; release metadata is omitted.",
      };
      return NextResponse.json(result, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }
    if (response.status === 404) {
      const result: QuantumReadinessResponse = {
        ...baseResponse(),
        release: {
          source: "GITHUB_PUBLIC_API",
          status: "NO_RELEASE",
          tagName: null,
          publishedAt: null,
          url: null,
        },
      };
      return NextResponse.json(result, {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }
    if (!response.ok) {
      throw new Error(`GitHub API returned HTTP ${response.status}.`);
    }
    const payload: unknown = await response.json();
    if (!isRecord(payload)) throw new Error("GitHub release response was invalid.");
    const result: QuantumReadinessResponse = {
      ...baseResponse(),
      release: {
        source: "GITHUB_PUBLIC_API",
        status: "PUBLISHED",
        tagName: typeof payload.tag_name === "string" ? payload.tag_name : null,
        publishedAt: typeof payload.published_at === "string" ? payload.published_at : null,
        url: typeof payload.html_url === "string" ? payload.html_url : null,
      },
    };
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (error) {
    const result: QuantumReadinessResponse = {
      ...baseResponse(),
      release: {
        source: "GITHUB_PUBLIC_API_UNAVAILABLE",
        status: "UNAVAILABLE",
        tagName: null,
        publishedAt: null,
        url: null,
      },
      notice: error instanceof Error ? error.message : "GitHub release status unavailable.",
    };
    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }
}
