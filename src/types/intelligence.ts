export type NewsItem = {
  id: string;
  headline: string;
  countryName: string;
  iso2: string;
  category: "TRADE" | "SECURITY" | "MONETARY" | "ENERGY" | "DIPLOMACY";
  classification?:
    | "TARIFFS"
    | "MARITIME"
    | "ENERGY"
    | "MACRO"
    | "DIPLOMACY"
    | "GEOPOLITICS"
    | "COMMODITIES";
  feedCategory?: NewsFeedCategory;
  impactAssets?: string[];
  relatedCount?: number;
  relatedSources?: Array<{
    headline: string;
    source: string;
    url?: string;
  }>;
  publishedAt: string;
  publishedTimestamp?: number;
  location: [number, number] | null;
  summary: string;
  article: string;
  fullContent?: string;
  url?: string;
  impact: string;
  source: string;
  sentiment?: "POSITIVE" | "NEUTRAL" | "NEGATIVE";
};

export type NewsFeedCategory =
  | "GEOPOLITICS"
  | "CENTRAL BANKS"
  | "CPI & INFLATION"
  | "GDP & LABOR"
  | "OIL & ENERGY"
  | "GOLD & METALS"
  | "EQUITIES"
  | "FX & CURRENCIES"
  | "CRYPTO"
  | "MARITIME";

export type MapLayer =
  | "Geopolitics"
  | "Maritime"
  | "Markets"
  | "Air Traffic";
export type TerminalMode = MapLayer;
export type FlyToRequest = {
  center: [number, number];
  zoom: number;
  pitch: number;
};

export type MarketQuote = {
  symbol: string;
  name: string;
  category: "ENERGY" | "METALS" | "EQUITIES & RATES" | "FX & DIGITAL ASSETS";
  price: number;
  change: number | null;
  changePercent: number | null;
  currency: string;
  history: number[];
  timestamp: number;
  source: "YAHOO FINANCE" | "COINGECKO";
};

export type WhaleTransaction = {
  txid: string;
  hash: string;
  asset: "BTC";
  amountBtc: number;
  usdValue: number;
  flowType: "EXCHANGE INFLOW" | "COLD OUTFLOW" | "WHALE TRANSFER";
  flowDirection: "INBOUND" | "OUTBOUND" | "PEER_TO_PEER";
  assetLabel: "EXCHANGE INFLOW // BTC" | "COLD OUTFLOW // BTC" | "WHALE TRANSFER // BTC";
  timestamp: number;
  sizeTier: "WHALE" | "MEGA WHALE" | "MEGALODON";
};

export type TrackedWallet = {
  id: string;
  name: string;
  address: string | null;
  balanceBtc: number | null;
  usdValue: number | null;
  note?: string;
};

export type WhalesResponse = {
  transactions: WhaleTransaction[];
  wallets: TrackedWallet[];
  btcUsd: number | null;
  source: string;
  live: boolean;
  notice?: string;
  updatedAt: string;
};

export type PredictionMarket = {
  id: string;
  question: string;
  category: "GEOPOLITICS" | "MACRO" | "MARKETS";
  yes: number | null;
  no: number | null;
  volume: number;
  volumeUnit?: "USD" | "CONTRACTS" | "MANA" | "UNAVAILABLE";
  url: string;
  endDate?: string;
};

export type Chokepoint = {
  id: string;
  name: string;
  region: string;
  coordinates: [number, number];
  vessels24h: number | null;
  vesselsObserved: number;
  breakdown: {
    crudeTankers: number | null;
    containerCargo: number | null;
    lngCarriers: number | null;
    bulk: number | null;
  };
  tradeShare: string | null;
  tradeVolume: string | null;
  threat: "UNASSESSED" | "NORMAL" | "ELEVATED" | "HIGH ALERT";
  trafficMode: "AIS OBSERVED" | "MODELED BASELINE";
  source: string;
  sourceNote: string;
};

export type VesselTelemetry = {
  id: string;
  name: string;
  type: "TANKER" | "CONTAINER" | "LNG" | "BULK" | "CARGO" | "OTHER";
  chokepointId: string | null;
  coordinates: [number, number];
  speedKnots: number;
  course: number;
  timestamp: number;
  mode?: "AIS LIVE" | "MODELED";
};

export type FlightTelemetry = {
  id: string;
  callsign: string;
  originCountry: string;
  coordinates: [number, number];
  altitudeMeters: number | null;
  speedMetersPerSecond: number | null;
  heading: number | null;
  onGround: boolean;
  lastContact: number;
};

export type SearchLocation = {
  label: string;
  longitude: number;
  latitude: number;
  kind: "COUNTRY" | "CHOKEPOINT" | "CITY";
  iso2?: string;
};

export type CountryProfile = {
  name: string;
  iso2: string;
  iso3: string;
  capital: string;
  region: string;
  population: string;
  gdp: string;
  source?: string;
  risk: "UNASSESSED" | "LOW" | "GUARDED" | "ELEVATED" | "HIGH";
  summary: string;
};

export type FeedResponse = {
  items: NewsItem[];
  source: string;
  live: boolean;
  notice?: string;
  updatedAt: string;
};

export type MarketsResponse = {
  quotes: MarketQuote[];
  source: string;
  live: boolean;
  notice?: string;
  updatedAt: string;
};

export type DerivativesContract = {
  symbol: string;
  fundingRate: number | null;
  openInterest: number | null;
  nextFundingTime: number | null;
  volume24hUsd?: number | null;
  lastPriceUsd?: number | null;
  basisPercent?: number | null;
};

export type DerivativesMover = {
  id: string;
  name: string;
  symbol: string;
  priceUsd: number | null;
  changePercent24h: number;
};

export type DerivativesResponse = {
  globalMarketCapUsd: number | null;
  bitcoinDominancePercent: number | null;
  contracts: DerivativesContract[];
  gainers: DerivativesMover[];
  losers: DerivativesMover[];
  source: string;
  live: boolean;
  notice?: string;
  updatedAt: string;
};

export type EconomicCalendarEvent = {
  id: string;
  title: string;
  country: string;
  impact: "HIGH IMPACT" | "MEDIUM" | "LOW";
  date: string;
  timestamp: number;
  previous: string | null;
  forecast: string | null;
  actual: string | null;
};

export type CentralBankRate = {
  id: string;
  institution: string;
  region: string;
  ratePercent: number | null;
  displayRate?: string;
  observationDate: string | null;
  series: string;
  kind: "POLICY RATE" | "TREASURY YIELD";
};

export type EconomicCalendarResponse = {
  events: EconomicCalendarEvent[];
  rates: CentralBankRate[];
  source: string;
  live: boolean;
  notice?: string;
  updatedAt: string;
};

export type PredictionsResponse = {
  predictions: PredictionMarket[];
  source: string;
  live: boolean;
  notice?: string;
  updatedAt: string;
};

export type MaritimeResponse = {
  chokepoints: Chokepoint[];
  vessels: VesselTelemetry[];
  source: string;
  liveAisConnected: boolean;
  coverageStartedAt?: string;
  notice: string;
  updatedAt: string;
};

export type VesselsResponse = {
  vessels: VesselTelemetry[];
  source: string;
  live: boolean;
  notice?: string;
  updatedAt: string;
};

export type FlightResponse = {
  flights: FlightTelemetry[];
  live: boolean;
  stale: boolean;
  simulated: boolean;
  source: string;
  notice?: string;
  updatedAt: string;
};

export type CountryFeatureProperties = {
  ADMIN?: string;
  NAME?: string;
  name?: string;
  ISO_A2?: string;
  ISO_A3?: string;
  ADM0_A3?: string;
  "ISO3166-1-Alpha-2"?: string;
  "ISO3166-1-Alpha-3"?: string;
  [key: string]: unknown;
};
