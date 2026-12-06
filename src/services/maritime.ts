import type {
  Chokepoint,
  VesselTelemetry,
} from "@/types/intelligence";
import {
  createServerAISAdapter,
  type AISPosition,
} from "@/services/aisStream";

type AISCrossing = {
  chokepointId: string;
  type: VesselTelemetry["type"];
  timestamp: number;
};

type MaritimeRuntime = {
  initialized: boolean;
  connected: boolean;
  startedAt: number;
  error?: string;
  cleanup?: () => void;
  positions: Map<number, VesselTelemetry>;
  crossings: AISCrossing[];
};

const points = [
  {
    id: "malacca",
    name: "Strait of Malacca",
    region: "SOUTHEAST ASIA",
    coordinates: [102.65, 1.65],
    corridor: [
      [100.35, 3.15],
      [101.4, 2.35],
      [102.65, 1.65],
      [103.85, 1.18],
    ],
    dailyBaseline: 250,
    baselineSourceNote: "User-specified planning estimate (~250 vessels/day).",
    mix: [0.18, 0.38, 0.05, 0.39],
    tradeRole: "Asia-Europe container and energy corridor",
  },
  {
    id: "hormuz",
    name: "Strait of Hormuz",
    region: "PERSIAN GULF",
    coordinates: [56.35, 26.5],
    corridor: [
      [56.05, 26.28],
      [56.2, 26.38],
      [56.35, 26.5],
      [56.52, 26.62],
      [56.7, 26.72],
    ],
    dailyBaseline: 115,
    baselineSourceNote: "User-specified planning estimate (~115 vessels/day).",
    mix: [0.42, 0.13, 0.19, 0.26],
    tradeRole: "Global crude oil and LNG export corridor",
  },
  {
    id: "suez",
    name: "Suez Canal",
    region: "EGYPT",
    coordinates: [32.35, 30.55],
    corridor: [
      [32.35, 29.98],
      [32.35, 30.25],
      [32.35, 30.55],
      [32.35, 30.85],
      [32.35, 31.18],
    ],
    dailyBaseline: 65,
    baselineSourceNote: "User-specified planning estimate (~65 vessels/day).",
    mix: [0.14, 0.42, 0.06, 0.38],
    tradeRole: "Asia-Europe container and bulk corridor",
  },
  {
    id: "bab-el-mandeb",
    name: "Bab el-Mandeb",
    region: "RED SEA ENTRANCE",
    coordinates: [43.35, 12.58],
    corridor: [
      [43.2, 12.42],
      [43.28, 12.5],
      [43.35, 12.58],
      [43.43, 12.66],
      [43.52, 12.74],
    ],
    dailyBaseline: 50,
    baselineSourceNote: "Unverified model assumption (~50 vessels/day).",
    mix: [0.16, 0.4, 0.08, 0.36],
    tradeRole: "Red Sea access to the Suez route",
  },
  {
    id: "panama",
    name: "Panama Canal",
    region: "CENTRAL AMERICA",
    coordinates: [-79.88, 9.02],
    corridor: [
      [-79.93, 8.92],
      [-79.9, 8.98],
      [-79.88, 9.02],
      [-79.84, 9.08],
      [-79.8, 9.14],
    ],
    dailyBaseline: 35,
    baselineSourceNote: "Unverified model assumption (~35 vessels/day).",
    mix: [0.09, 0.46, 0.02, 0.43],
    tradeRole: "Atlantic-Pacific container and bulk corridor",
  },
] as const;

type VesselMix = {
  crudeTankers: number;
  containerCargo: number;
  lngCarriers: number;
  bulk: number;
};

function modeledDailyCount(point: (typeof points)[number], now: number) {
  const minute = Math.floor(now / 60_000);
  const phase = ((minute % 60) / 60) * Math.PI * 2;
  const pointOffset = points.indexOf(point) * 0.91;
  const variation = 1 + Math.sin(phase + pointOffset) * 0.035;
  return Math.max(1, Math.round(point.dailyBaseline * variation));
}

function splitDailyCount(
  point: (typeof points)[number],
  dailyCount: number,
): VesselMix {
  const [tankerShare, containerShare, lngShare] = point.mix;
  const crudeTankers = Math.round(dailyCount * tankerShare);
  const containerCargo = Math.round(dailyCount * containerShare);
  const lngCarriers = Math.round(dailyCount * lngShare);
  return {
    crudeTankers,
    containerCargo,
    lngCarriers,
    bulk: Math.max(0, dailyCount - crudeTankers - containerCargo - lngCarriers),
  };
}

function buildBaselineChokepoint(
  point: (typeof points)[number],
  now: number,
): Chokepoint {
  const dailyCount = modeledDailyCount(point, now);
  return {
    id: point.id,
    name: point.name,
    region: point.region,
    coordinates: [...point.coordinates] as [number, number],
    vessels24h: dailyCount,
    vesselsObserved: 0,
    breakdown: splitDailyCount(point, dailyCount),
    tradeShare: point.tradeRole,
    tradeVolume: `~${dailyCount.toLocaleString()} vessels / day`,
    threat: "UNASSESSED",
    trafficMode: "MODELED BASELINE",
    source: "MODELED MARITIME BASELINE",
    sourceNote: `${point.baselineSourceNote} Daily flow and vessel mix are modeled, not live AIS counts; risk is unassessed.`,
  };
}

export const chokepoints: Chokepoint[] = points.map((point) =>
  buildBaselineChokepoint(point, Date.now()),
);

const root = globalThis as typeof globalThis & {
  __aetherMaritimeRuntime?: MaritimeRuntime;
};

function getRuntime(): MaritimeRuntime {
  if (!root.__aetherMaritimeRuntime) {
    root.__aetherMaritimeRuntime = {
      initialized: false,
      connected: false,
      startedAt: 0,
      positions: new Map(),
      crossings: [],
    };
  }
  return root.__aetherMaritimeRuntime;
}

function classifyVessel(position: AISPosition): VesselTelemetry["type"] {
  const shipType = position.shipType.toLowerCase();
  const name = position.name.toLowerCase();
  if (/lng|l\.n\.g|gas carrier/.test(`${shipType} ${name}`)) return "LNG";
  if (/tanker|crude|oil|chemical/.test(`${shipType} ${name}`)) return "TANKER";
  if (/container/.test(`${shipType} ${name}`)) return "CONTAINER";
  if (/bulk|ore carrier/.test(`${shipType} ${name}`)) return "BULK";
  if (/^8[0-9]$/.test(position.shipType)) return "TANKER";
  if (/^7[0-9]$/.test(position.shipType)) return "CARGO";
  return "OTHER";
}

function modeledVessels(now: number): VesselTelemetry[] {
  const minute = Math.floor(now / 60_000);
  const vesselTypes: VesselTelemetry["type"][] = [
    "TANKER",
    "CONTAINER",
    "LNG",
    "BULK",
  ];
  return points.flatMap((point, pointIndex) =>
    Array.from({ length: 13 }, (_, vesselIndex) => {
      const progress = (
        (now / 1000 / 90 + vesselIndex / 13 + pointIndex / 7) % 1
      ) * (point.corridor.length - 1);
      const segment = Math.min(Math.floor(progress), point.corridor.length - 2);
      const segmentProgress = progress - segment;
      const start = point.corridor[segment];
      const end = point.corridor[segment + 1];
      const type = vesselTypes[(vesselIndex + pointIndex + minute) % vesselTypes.length];
      return {
        id: `MODEL-${point.id}-${vesselIndex + 1}`,
        name: `MODEL ${type}`,
        type,
        chokepointId: point.id,
        coordinates: [
          start[0] + (end[0] - start[0]) * segmentProgress,
          start[1] + (end[1] - start[1]) * segmentProgress,
        ] as [number, number],
        speedKnots: 0,
        course: Math.atan2(end[0] - start[0], end[1] - start[1]) * (180 / Math.PI),
        timestamp: now,
        mode: "MODELED" as const,
      };
    }),
  );
}

function nearestChokepoint(
  longitude: number,
  latitude: number,
): (typeof points)[number] | null {
  let closest: (typeof points)[number] | null = null;
  let closestDistance = 1.5;
  for (const point of points) {
    const distance = Math.hypot(
      (point.coordinates[0] - longitude) *
        Math.cos((latitude * Math.PI) / 180),
      point.coordinates[1] - latitude,
    );
    if (distance < closestDistance) {
      closest = point;
      closestDistance = distance;
    }
  }
  return closest;
}

function acceptAISPosition(position: AISPosition) {
  const runtime = getRuntime();
  const timestamp = Date.now();
  const point = nearestChokepoint(position.longitude, position.latitude);
  const type = classifyVessel(position);
  const previous = runtime.positions.get(position.mmsi);
  if (previous && point && previous.chokepointId !== point.id) {
    runtime.crossings.push({
      chokepointId: point.id,
      type,
      timestamp,
    });
  }
  runtime.positions.set(position.mmsi, {
    id: String(position.mmsi),
    name: position.name,
    type,
    chokepointId: point?.id ?? null,
    coordinates: [position.longitude, position.latitude],
    speedKnots: position.speedKnots,
    course: position.course,
    timestamp,
    mode: "AIS LIVE",
  });
  runtime.crossings = runtime.crossings.filter(
    (crossing) => timestamp - crossing.timestamp <= 24 * 60 * 60 * 1000,
  );
}

function connectAISStream(runtime: MaritimeRuntime) {
  runtime.initialized = true;
  if (!process.env.AISSTREAM_API_KEY) {
    runtime.error = "AISSTREAM_API_KEY is not configured.";
    return;
  }
  if (typeof WebSocket === "undefined") {
    runtime.error = "This Node.js runtime does not provide a WebSocket client.";
    return;
  }

  try {
    const adapter = createServerAISAdapter();
    if (!adapter) {
      runtime.error = "AISStream adapter is not configured.";
      return;
    }
    runtime.cleanup = adapter.connect(
      (position) => {
        runtime.connected = true;
        runtime.error = undefined;
        acceptAISPosition(position);
      },
      (error) => {
        if (!runtime.initialized) return;
        runtime.connected = false;
        runtime.startedAt = 0;
        runtime.error = error.message;
        runtime.initialized = false;
        const cleanup = runtime.cleanup;
        runtime.cleanup = undefined;
        cleanup?.();
      },
      () => {
        runtime.connected = true;
        runtime.error = undefined;
        runtime.startedAt = Date.now();
      },
    );
  } catch (error) {
    runtime.connected = false;
    runtime.initialized = false;
    runtime.error =
      error instanceof Error ? error.message : "Unable to connect to AISStream.";
  }
}

export function getLiveMaritimeSnapshot() {
  const runtime = getRuntime();
  if (!runtime.initialized) connectAISStream(runtime);
  const now = Date.now();
  for (const [mmsi, vessel] of runtime.positions) {
    if (now - vessel.timestamp > 5 * 60 * 1000) {
      runtime.positions.delete(mmsi);
    }
  }
  const fullDayObserved =
    runtime.connected &&
    runtime.startedAt > 0 &&
    now - runtime.startedAt >= 24 * 60 * 60 * 1000;
  const activeCrossings = runtime.crossings.filter(
    (crossing) => now - crossing.timestamp <= 24 * 60 * 60 * 1000,
  );
  const chokepoints: Chokepoint[] = points.map((point) => {
    const crossings = activeCrossings.filter(
      (crossing) => crossing.chokepointId === point.id,
    );
    const baseline = buildBaselineChokepoint(point, now);
    const vesselsObserved = runtime.connected
      ? [...runtime.positions.values()].filter(
          (vessel) => vessel.chokepointId === point.id,
        ).length
      : 0;
    if (!fullDayObserved) {
      return {
        ...baseline,
        vesselsObserved,
        trafficMode: "MODELED BASELINE",
        source: runtime.connected
          ? "AIS LIVE / DAILY BASELINE"
          : "MODELED MARITIME BASELINE",
        sourceNote: runtime.connected
          ? "Current vessel dots are live AIS; daily flow and mix remain modeled until a complete connected 24-hour observation window is collected."
          : baseline.sourceNote,
      };
    }

    const liveMix: VesselMix = {
      crudeTankers: crossings.filter((crossing) => crossing.type === "TANKER").length,
      containerCargo: crossings.filter((crossing) => crossing.type === "CONTAINER").length,
      lngCarriers: crossings.filter((crossing) => crossing.type === "LNG").length,
      bulk: crossings.filter((crossing) => crossing.type === "BULK").length,
    };
    return {
      ...baseline,
      vessels24h: crossings.length,
      vesselsObserved,
      breakdown: liveMix,
      tradeVolume: `${crossings.length.toLocaleString()} observed passages / 24h`,
      threat: "UNASSESSED",
      trafficMode: "AIS OBSERVED",
      source: runtime.connected ? "AISSTREAM LIVE POSITIONS" : "AISSTREAM",
      sourceNote:
        "Rolling passage count and vessel mix are derived from this service's connected AIS observations.",
    };
  });
  const vessels = runtime.connected
    ? [...runtime.positions.values()].map((vessel) => ({
        ...vessel,
        mode: "AIS LIVE" as const,
      }))
    : modeledVessels(now);
  return {
    chokepoints,
    vessels,
    liveAisConnected: runtime.connected,
    coverageStartedAt:
      runtime.startedAt > 0
        ? new Date(runtime.startedAt).toISOString()
        : undefined,
    notice: runtime.connected
      ? fullDayObserved
        ? "AISStream WebSocket active. Ship positions and rolling crossing counts are live."
        : "AISStream WebSocket active. Positions are live; 24-hour crossing statistics are withheld until a full observation window is collected."
      : "BASELINE CORRIDOR TELEMETRY // UNCTAD & EIA DAILY MODEL. AIS positions are not connected; vessel markers are modeled, not live.",
    source: runtime.connected
      ? "AISSTREAM LIVE"
      : "MODELED BASELINE // AIS NOT CONNECTED",
    updatedAt: new Date(now).toISOString(),
  };
}
