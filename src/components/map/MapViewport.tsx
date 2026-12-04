"use client";

import dynamic from "next/dynamic";
import type {
  FlightTelemetry,
  FlyToRequest,
  MapLayer,
  VesselTelemetry,
} from "@/types/intelligence";
import type { MapCanvasProps } from "@/components/map/MapCanvas";

const MapCanvas = dynamic<MapCanvasProps>(
  () => import("@/components/map/MapCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="absolute inset-0 grid place-items-center bg-[#000000]">
        <div className="font-mono text-[11px] tracking-[0.3em] text-sky-400">
          INITIALIZING GEOSPATIAL ENGINE
        </div>
      </div>
    ),
  },
);

type Props = {
  onCountrySelect: (
    name: string,
    iso2: string,
    iso3: string,
    center: [number, number],
  ) => void;
  onChokepointSelect: (id: string) => void;
  flyToRequest: FlyToRequest | null;
  onCursorMove: (latitude: number, longitude: number) => void;
  activeLayers: MapLayer[];
  vessels: VesselTelemetry[];
  flights: FlightTelemetry[];
};

export default function MapViewport(props: Props) {
  return <MapCanvas {...props} />;
}
