import type { VesselTelemetry } from "@/types/intelligence";

type AISStreamPosition = {
  MessageType?: string;
  MetaData?: {
    MMSI?: number;
    ShipName?: string;
    ShipType?: string;
  };
  Message?: {
    PositionReport?: {
      Latitude?: number;
      Longitude?: number;
      Sog?: number;
      Cog?: number;
    };
  };
};

export type AISPosition = {
  mmsi: number;
  name: string;
  shipType: string;
  latitude: number;
  longitude: number;
  speedKnots: number;
  course: number;
};

export type AISStreamSocket = Pick<
  WebSocket,
  "send" | "close" | "addEventListener"
>;

export function normalizeAISMessage(payload: AISStreamPosition): AISPosition | null {
  const report = payload.Message?.PositionReport;
  const mmsi = payload.MetaData?.MMSI;
  if (
    payload.MessageType !== "PositionReport" ||
    !report ||
    typeof mmsi !== "number" ||
    typeof report.Latitude !== "number" ||
    typeof report.Longitude !== "number"
  ) {
    return null;
  }
  return {
    mmsi,
    name: payload.MetaData?.ShipName?.trim() || `MMSI ${mmsi}`,
    shipType: payload.MetaData?.ShipType ?? "Unknown",
    latitude: report.Latitude,
    longitude: report.Longitude,
    speedKnots: report.Sog ?? 0,
    course: report.Cog ?? 0,
  };
}

export class AISStreamAdapter {
  private socket: AISStreamSocket | null = null;

  constructor(
    private readonly createSocket: (url: string) => AISStreamSocket,
    private readonly apiKey: string,
    private readonly boundingBoxes: [[number, number], [number, number]][],
  ) {}

  connect(
    onPosition: (position: AISPosition) => void,
    onError: (error: Error) => void,
    onConnected?: () => void,
  ): () => void {
    if (!this.apiKey) {
      throw new Error("AISSTREAM_API_KEY is required for live AIS telemetry.");
    }

    const socket = this.createSocket("wss://stream.aisstream.io/v0/stream");
    this.socket = socket;
    socket.addEventListener("open", () => {
      try {
        socket.send(
          JSON.stringify({
            API_KEY: this.apiKey,
            BoundingBoxes: this.boundingBoxes,
            FilterMessageTypes: ["PositionReport"],
          }),
        );
        onConnected?.();
      } catch (error) {
        onError(
          error instanceof Error
            ? error
            : new Error("Unable to subscribe to AISStream."),
        );
      }
    });
    socket.addEventListener("message", (event) => {
      try {
        const payload =
          typeof event.data === "string"
            ? (JSON.parse(event.data) as AISStreamPosition)
            : null;
        if (!payload) return;
        const position = normalizeAISMessage(payload);
        if (position) onPosition(position);
      } catch (error) {
        onError(
          error instanceof Error ? error : new Error("Invalid AIS stream message."),
        );
      }
    });
    socket.addEventListener("error", () =>
      onError(new Error("AISStream WebSocket connection failed.")),
    );
    socket.addEventListener("close", () =>
      onError(new Error("AISStream WebSocket connection closed.")),
    );

    return () => {
      socket.close();
      if (this.socket === socket) this.socket = null;
    };
  }
}

export function createServerAISAdapter(): AISStreamAdapter | null {
  const apiKey = process.env.AISSTREAM_API_KEY;
  if (!apiKey) return null;
  return new AISStreamAdapter(
    (url) => new WebSocket(url),
    apiKey,
    [
      [[-180, -5], [180, 35]],
      [[-85, 5], [-74, 12]],
      [[28, 29], [60, 32]],
    ],
  );
}

export type AISVessel = VesselTelemetry;
