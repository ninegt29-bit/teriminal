import type { HorizonSpec, PortfolioAnalysisResult } from "@/lib/quantEngine";

export type PortfolioApiResponse = PortfolioAnalysisResult & {
  symbols: string[];
  dateRange: { start: string; end: string };
};

export type EventProbabilityResponse = {
  symbol: string;
  targetMovePct: number;
  horizonDays: number;
  sampleSize: number;
  empiricalProbability: number;
  studentTProbability: number;
  normalProbability: number;
  degreesOfFreedom: number | null;
  skewness: number;
  excessKurtosis: number;
  volRegimeRatio: number | null;
};

export type QuantumReadinessResponse = {
  standards: Array<{ id: "FIPS 203" | "FIPS 204" | "FIPS 205"; name: string; purpose: string }>;
  factors: Array<{
    key: "signatureAlgo" | "nistMigration" | "ledgerPubkeyExposure" | "custodyDependency";
    weightPercent: number;
    score: number | null;
    status: "NOT_ASSESSED";
    evidence: string;
  }>;
  weightedScore: number | null;
  release: {
    source: "GITHUB_PUBLIC_API" | "STATIC_AUDIT_ONLY" | "GITHUB_PUBLIC_API_UNAVAILABLE";
    status: "PUBLISHED" | "NO_RELEASE" | "RATE_LIMITED" | "UNAVAILABLE";
    tagName: string | null;
    publishedAt: string | null;
    url: string | null;
  };
  notice?: string;
};

export type PortfolioApiRequest = {
  symbols: string[];
  weights: number[];
  horizon: HorizonSpec;
  riskFreeRateAnnual: number;
  paths?: number;
  seed?: number;
};
