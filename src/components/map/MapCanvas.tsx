"use client";

import { useEffect, useRef } from "react";
import maplibregl, {
  type GeoJSONSource,
  type Map as MapLibreMap,
  type MapMouseEvent,
} from "maplibre-gl";
import type {
  Feature,
  FeatureCollection,
  Geometry,
  LineString,
  Point,
} from "geojson";
import { chokepoints } from "@/services/maritime";
import type {
  CountryFeatureProperties,
  FlightTelemetry,
  FlyToRequest,
  MapLayer,
  VesselTelemetry,
} from "@/types/intelligence";

export type MapCanvasProps = {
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

const COUNTRIES_URL =
  "https://cdn.jsdelivr.net/gh/datasets/geo-countries@master/data/countries.geojson";

const maritimeSignals: FeatureCollection<
  Point,
  { name: string; id: string; region: string }
> = {
  type: "FeatureCollection",
  features: chokepoints.map((point) => ({
    type: "Feature",
    properties: { name: point.name, id: point.id, region: point.region },
    geometry: { type: "Point", coordinates: point.coordinates },
  })),
};

type GlobalHubProperties = {
  name: string;
  category: "PORT" | "FINANCE" | "ENERGY";
};

function globalHub(
  name: string,
  category: GlobalHubProperties["category"],
  coordinates: [number, number],
): Feature<Point, GlobalHubProperties> {
  return {
    type: "Feature",
    properties: { name, category },
    geometry: { type: "Point", coordinates },
  };
}

const globalHubs: FeatureCollection<Point, GlobalHubProperties> = {
  type: "FeatureCollection",
  features: [
    globalHub("Rotterdam", "PORT", [4.48, 51.92]),
    globalHub("London", "FINANCE", [-0.12, 51.51]),
    globalHub("New York", "FINANCE", [-74.01, 40.71]),
    globalHub("Houston", "ENERGY", [-95.37, 29.76]),
    globalHub("Los Angeles", "PORT", [-118.24, 33.74]),
    globalHub("Panama Canal", "PORT", [-79.88, 9.02]),
    globalHub("Sao Paulo", "FINANCE", [-46.63, -23.55]),
    globalHub("Dubai", "ENERGY", [55.27, 25.2]),
    globalHub("Mumbai", "PORT", [72.88, 19.08]),
    globalHub("Singapore", "PORT", [103.82, 1.26]),
    globalHub("Hong Kong", "FINANCE", [114.17, 22.32]),
    globalHub("Shanghai", "PORT", [121.47, 31.23]),
    globalHub("Tokyo", "FINANCE", [139.69, 35.68]),
    globalHub("Busan", "PORT", [129.08, 35.18]),
    globalHub("Sydney", "FINANCE", [151.21, -33.87]),
    globalHub("Frankfurt", "FINANCE", [8.68, 50.11]),
    globalHub("Paris", "FINANCE", [2.35, 48.86]),
    globalHub("Zurich", "FINANCE", [8.54, 47.37]),
    globalHub("Chicago", "FINANCE", [-87.63, 41.88]),
    globalHub("Seoul", "FINANCE", [126.98, 37.57]),
    globalHub("Beijing", "FINANCE", [116.41, 39.9]),
    globalHub("Hamburg", "PORT", [9.99, 53.55]),
    globalHub("Valencia", "PORT", [-0.38, 39.45]),
    globalHub("Jebel Ali", "PORT", [55.06, 24.99]),
    globalHub("Karachi", "PORT", [67.01, 24.86]),
    globalHub("Colombo", "PORT", [79.86, 6.93]),
    globalHub("Port Klang", "PORT", [101.4, 3]),
    globalHub("Shenzhen", "PORT", [114.05, 22.54]),
    globalHub("Kaohsiung", "PORT", [120.3, 22.63]),
    globalHub("Vancouver", "PORT", [-123.12, 49.28]),
    globalHub("Santos", "PORT", [-46.32, -23.96]),
    globalHub("Durban", "PORT", [31.02, -29.87]),
    globalHub("Stavanger", "ENERGY", [5.73, 58.97]),
    globalHub("Baku", "ENERGY", [49.87, 40.4]),
    globalHub("Ras Tanura", "ENERGY", [50.16, 26.64]),
    globalHub("Basra", "ENERGY", [47.78, 30.5]),
    globalHub("Doha", "ENERGY", [51.53, 25.29]),
    globalHub("Calgary", "ENERGY", [-114.07, 51.04]),
    globalHub("Midland", "ENERGY", [-102.08, 31.99]),
    globalHub("Georgetown", "ENERGY", [-58.16, 6.8]),
  ],
};

const shippingRoutes: FeatureCollection<
  LineString,
  { name: string; category: "CYAN" | "AMBER" }
> = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { name: "ASIA / EUROPE", category: "CYAN" },
      geometry: {
        type: "LineString",
        coordinates: [
          [122, 31],
          [120, 27],
          [117, 22],
          [114, 16],
          [110, 9],
          [106, 4],
          [103.85, 1.18],
          [102.65, 1.65],
          [101.4, 2.35],
          [100.35, 3.15],
          [97, 1],
          [92, -3],
          [84, -6],
          [72, -7],
          [61, -3],
          [53, 8],
          [48, 12],
          [43.52, 12.74],
          [43.35, 12.58],
          [43.2, 12.42],
          [41, 15],
          [38, 21],
          [35, 27],
          [32.35, 29.98],
          [32.35, 30.25],
          [32.35, 30.55],
          [32.35, 30.85],
          [32.35, 31.18],
          [34, 33],
          [27, 35],
          [16, 37],
          [7, 37],
          [-5.6, 35.9],
          [-9, 40],
          [-8, 45],
          [-2, 49],
          [3.8, 52],
        ],
      },
    },
    {
      type: "Feature",
      properties: { name: "GULF / EUROPE ENERGY", category: "AMBER" },
      geometry: {
        type: "LineString",
        coordinates: [
          [50, 26.5],
          [53, 26.3],
          [56.05, 26.28],
          [56.2, 26.38],
          [56.35, 26.5],
          [56.52, 26.62],
          [56.7, 26.72],
          [59, 24],
          [58, 20],
          [54, 16],
          [49, 13],
          [43.52, 12.74],
          [43.35, 12.58],
          [43.2, 12.42],
          [41, 15],
          [38, 21],
          [35, 27],
          [32.35, 29.98],
          [32.35, 30.25],
          [32.35, 30.55],
          [32.35, 30.85],
          [32.35, 31.18],
          [34, 33],
          [27, 35],
          [16, 37],
          [7, 37],
          [-5.6, 35.9],
          [-9, 40],
          [-8, 45],
          [-2, 49],
          [3.8, 52],
        ],
      },
    },
    {
      type: "Feature",
      properties: { name: "PACIFIC / PANAMA", category: "AMBER" },
      geometry: {
        type: "LineString",
        coordinates: [
          [122, 31],
          [135, 26],
          [150, 20],
          [168, 12],
          [178, 6],
          [-170, 3],
          [-150, 2],
          [-130, 4],
          [-110, 6],
          [-95, 7.5],
          [-85, 8.5],
          [-79.93, 8.92],
          [-79.9, 8.98],
          [-79.88, 9.02],
          [-79.84, 9.08],
          [-79.8, 9.14],
          [-79.3, 10],
          [-77, 12],
          [-75, 15],
          [-78, 20],
          [-85, 25],
          [-97, 26],
          [-110, 28],
          [-118.2, 34.1],
        ],
      },
    },
  ],
};

function vesselFeatures(
  vessels: VesselTelemetry[],
): FeatureCollection<Point, { name: string; type: string; mode: string }> {
  return {
    type: "FeatureCollection",
    features: vessels.map((vessel) => ({
      type: "Feature",
      id: vessel.id,
      properties: {
        name: vessel.name,
        type: vessel.type,
        mode: vessel.mode ?? "AIS LIVE",
      },
      geometry: {
        type: "Point",
        coordinates: vessel.coordinates,
      },
    })),
  };
}

function flightFeatures(
  flights: FlightTelemetry[],
): FeatureCollection<Point, { callsign: string; heading: number }> {
  return {
    type: "FeatureCollection",
    features: flights
      .filter((flight) => !flight.onGround)
      .map((flight) => ({
        type: "Feature",
        id: flight.id,
        properties: {
          callsign: flight.callsign || flight.id.toUpperCase(),
          heading: flight.heading ?? 0,
        },
        geometry: { type: "Point", coordinates: flight.coordinates },
      })),
  };
}

function getFeatureCenter(
  coordinates: unknown,
  fallback: [number, number],
): [number, number] {
  const positions: [number, number][] = [];
  const collect = (value: unknown) => {
    if (!Array.isArray(value)) return;
    if (typeof value[0] === "number" && typeof value[1] === "number") {
      positions.push([value[0], value[1]]);
      return;
    }
    value.forEach(collect);
  };
  collect(coordinates);
  if (positions.length === 0) return fallback;
  const longitudes = positions.map(([longitude]) => longitude);
  const latitudes = positions.map(([, latitude]) => latitude);
  const anchor = fallback[0];
  const unwrapped = longitudes.map((longitude) => {
    let adjusted = longitude;
    while (adjusted - anchor > 180) adjusted -= 360;
    while (adjusted - anchor < -180) adjusted += 360;
    return adjusted;
  });
  let centerLongitude =
    (Math.min(...unwrapped) + Math.max(...unwrapped)) / 2;
  if (centerLongitude > 180) centerLongitude -= 360;
  if (centerLongitude < -180) centerLongitude += 360;
  return [
    centerLongitude,
    (Math.min(...latitudes) + Math.max(...latitudes)) / 2,
  ];
}

function getGeometryCoordinates(geometry: Geometry): unknown {
  if (geometry.type === "GeometryCollection") {
    return geometry.geometries.map(getGeometryCoordinates);
  }
  return geometry.coordinates;
}

export default function MapCanvas({
  onCountrySelect,
  onChokepointSelect,
  flyToRequest,
  onCursorMove,
  activeLayers,
  vessels,
  flights,
}: MapCanvasProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const hoveredId = useRef<string | number | null>(null);
  const selectedCountryId = useRef<string | number | null>(null);
  const callbacks = useRef({
    onCountrySelect,
    onChokepointSelect,
    onCursorMove,
    activeLayers,
    vessels,
    flights,
  });

  useEffect(() => {
    callbacks.current = {
      onCountrySelect,
      onChokepointSelect,
      onCursorMove,
      activeLayers,
      vessels,
      flights,
    };
  }, [
    activeLayers,
    flights,
    onChokepointSelect,
    onCountrySelect,
    onCursorMove,
    vessels,
  ]);

  useEffect(() => {
    if (!mapContainer.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          "esri-dark-gray": {
            type: "raster",
            tiles: [
              "https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            attribution:
              '&copy; <a href="https://www.esri.com/">Esri</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          },
        },
        layers: [
          {
            id: "ocean-background",
            type: "background",
            paint: { "background-color": "#071326" },
          },
          {
            id: "dark-basemap",
            type: "raster",
            source: "esri-dark-gray",
            paint: {
              "raster-opacity": 0.36,
              "raster-saturation": -0.3,
              "raster-contrast": 0.35,
              "raster-brightness-min": 0,
              "raster-brightness-max": 0.4,
            },
          },
        ],
      },
      center: [15, 23],
      zoom: 1.55,
      minZoom: 1,
      maxZoom: 12,
      pitch: 16,
      bearing: -8,
      renderWorldCopies: false,
    });
    mapRef.current = map;

    map.on("load", async () => {
      map.setProjection({ type: "globe" });
      try {
        map.setSky({
          "sky-color": "#000000",
          "horizon-color": "#000000",
          "fog-color": "#071326",
          "fog-ground-blend": 0,
          "sky-horizon-blend": 0,
          "atmosphere-blend": 0.18,
        });
      } catch (error) {
        console.warn("Unable to apply custom globe sky.", error);
      }
      map.addSource("shipping-routes", {
        type: "geojson",
        data: shippingRoutes,
      });
      map.addLayer({
        id: "shipping-route-lines",
        type: "line",
        source: "shipping-routes",
        paint: {
          "line-color": [
            "match",
            ["get", "category"],
            "AMBER",
            "#D6A75A",
            "#38BDF8",
          ],
          "line-width": ["interpolate", ["linear"], ["zoom"], 1, 1.2, 6, 2.2],
          "line-opacity": 0.82,
          "line-dasharray": [2, 2],
        },
      });
      map.addLayer({
        id: "shipping-route-glow",
        type: "line",
        source: "shipping-routes",
        paint: {
          "line-color": [
            "match",
            ["get", "category"],
            "AMBER",
            "#D6A75A",
            "#38BDF8",
          ],
          "line-width": ["interpolate", ["linear"], ["zoom"], 1, 4, 6, 8],
          "line-opacity": 0.14,
        },
      });
      map.addSource("maritime-signals", {
        type: "geojson",
        data: maritimeSignals,
      });
      map.addLayer({
        id: "maritime-signals",
        type: "circle",
        source: "maritime-signals",
        paint: {
          "circle-radius": 5,
          "circle-color": "#050505",
          "circle-stroke-color": "#fbbf24",
          "circle-stroke-width": 1.6,
          "circle-stroke-opacity": 0.9,
        },
      });
      map.addLayer({
        id: "maritime-labels",
        type: "symbol",
        source: "maritime-signals",
        minzoom: 2,
        layout: {
          "text-field": ["concat", "// ", ["get", "name"]],
          "text-font": ["Open Sans Semibold"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 2, 7, 6, 10],
          "text-offset": [0, 1.65],
          "text-allow-overlap": true,
        },
        paint: {
          "text-color": "#fcd34d",
          "text-halo-color": "#000000",
          "text-halo-width": 1.5,
          "text-opacity": 0.9,
        },
      });
      map.addSource("vessel-telemetry", {
        type: "geojson",
        data: vesselFeatures(callbacks.current.vessels),
      });
      map.addLayer({
        id: "vessel-glow",
        type: "circle",
        source: "vessel-telemetry",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 3.2, 7, 5.2],
          "circle-color": [
            "match",
            ["get", "type"],
            "TANKER",
            "#F97316",
            "CONTAINER",
            "#38BDF8",
            "CARGO",
            "#38BDF8",
            "LNG",
            "#10B981",
            "BULK",
            "#EAB308",
            "#94A3B8",
          ],
          "circle-opacity": 0.28,
          "circle-blur": 0.9,
        },
      });
      map.addLayer({
        id: "vessel-markers",
        type: "circle",
        source: "vessel-telemetry",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 3, 2, 7, 4],
          "circle-color": [
            "match",
            ["get", "type"],
            "TANKER",
            "#F97316",
            "CONTAINER",
            "#38BDF8",
            "CARGO",
            "#38BDF8",
            "LNG",
            "#10B981",
            "BULK",
            "#EAB308",
            "#94A3B8",
          ],
          "circle-stroke-color": [
            "case",
            ["==", ["get", "mode"], "MODELED"],
            "#fbbf24",
            "#000000",
          ],
          "circle-stroke-width": 1.2,
          "circle-stroke-opacity": [
            "case",
            ["==", ["get", "mode"], "MODELED"],
            0.72,
            1,
          ],
          "circle-opacity": [
            "case",
            ["==", ["get", "mode"], "MODELED"],
            0.72,
            1,
          ],
        },
      });
      map.addSource("aircraft-telemetry", {
        type: "geojson",
        data: flightFeatures(callbacks.current.flights),
      });
      map.addLayer({
        id: "aircraft-markers",
        type: "symbol",
        source: "aircraft-telemetry",
        layout: {
          "text-field": "▲",
          "text-font": ["Open Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], 2, 8, 6, 13],
          "text-rotate": ["get", "heading"],
          "text-rotation-alignment": "map",
          "text-allow-overlap": true,
        },
        paint: {
          "text-color": "#38BDF8",
          "text-halo-color": "#000000",
          "text-halo-width": 1.5,
        },
      });
      map.addLayer({
        id: "aircraft-labels",
        type: "symbol",
        source: "aircraft-telemetry",
        minzoom: 5.5,
        layout: {
          "text-field": ["get", "callsign"],
          "text-font": ["Open Sans Regular"],
          "text-size": 8,
          "text-offset": [0, 1.2],
          "text-allow-overlap": true,
        },
        paint: {
          "text-color": "#bae6fd",
          "text-halo-color": "#000000",
          "text-halo-width": 1,
        },
      });
      for (const layerId of [
        "shipping-route-lines",
        "shipping-route-glow",
        "maritime-signals",
        "maritime-labels",
        "vessel-glow",
        "vessel-markers",
      ]) {
        map.setLayoutProperty(
          layerId,
          "visibility",
          callbacks.current.activeLayers.includes("Maritime")
            ? "visible"
            : "none",
        );
      }
      map.setLayoutProperty(
        "aircraft-markers",
        "visibility",
        callbacks.current.activeLayers.includes("Air Traffic")
          ? "visible"
          : "none",
      );
      map.setLayoutProperty(
        "aircraft-labels",
        "visibility",
        callbacks.current.activeLayers.includes("Air Traffic")
          ? "visible"
          : "none",
      );

      const telemetryTimer = window.setInterval(() => {
        const pulse = (Math.sin(Date.now() / 500) + 1) / 2;
        const vesselSource = map.getSource("vessel-telemetry") as
          | GeoJSONSource
          | undefined;
        vesselSource?.setData(vesselFeatures(callbacks.current.vessels));
        if (map.getLayer("maritime-signals")) {
          map.setPaintProperty("maritime-signals", "circle-radius", 4 + pulse * 3);
          map.setPaintProperty(
            "maritime-signals",
            "circle-stroke-opacity",
            0.45 + pulse * 0.5,
          );
        }
        if (map.getLayer("vessel-glow")) {
          map.setPaintProperty("vessel-glow", "circle-radius", 3 + pulse * 1.2);
        }
        if (map.getLayer("vessel-markers")) {
          map.setPaintProperty("vessel-markers", "circle-radius", 1.5 + pulse * 0.5);
          map.setPaintProperty(
            "vessel-markers",
            "circle-stroke-width",
            1 + pulse * 0.8,
          );
        }
      }, 300);
      map.once("remove", () => window.clearInterval(telemetryTimer));

      try {
        const response = await fetch(COUNTRIES_URL);
        if (!response.ok) {
          throw new Error(`Country boundaries returned ${response.status}`);
        }
        const boundaries = await response.json();
        if (!map.getStyle()) return;

        map.addSource("countries", {
          type: "geojson",
          data: boundaries,
          generateId: true,
        });
        map.addLayer({
          id: "country-fill",
          type: "fill",
          source: "countries",
          paint: {
            "fill-color": "#121B2E",
            "fill-opacity": 0.94,
          },
        });
        map.addLayer({
          id: "country-borders",
          type: "line",
          source: "countries",
          paint: {
            "line-color": "#254B75",
            "line-width": 0.7,
            "line-opacity": 0.7,
          },
        });
        map.addLayer({
          id: "country-hover",
          type: "line",
          source: "countries",
          paint: {
            "line-color": "#38BDF8",
            "line-width": 1.8,
            "line-opacity": [
              "case",
              [
                "any",
                ["boolean", ["feature-state", "hover"], false],
                ["boolean", ["feature-state", "selected"], false],
              ],
              0.95,
              0,
            ],
          },
        });
        map.addLayer({
          id: "country-hover-fill",
          type: "fill",
          source: "countries",
          paint: {
            "fill-color": "#38BDF8",
            "fill-opacity": [
              "case",
              [
                "any",
                ["boolean", ["feature-state", "hover"], false],
                ["boolean", ["feature-state", "selected"], false],
              ],
              0.2,
              0,
            ],
          },
        });
        map.addSource("global-hubs", {
          type: "geojson",
          data: globalHubs,
        });
        map.addLayer({
          id: "global-hub-glow",
          type: "circle",
          source: "global-hubs",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 3, 5, 6],
            "circle-color": [
              "match",
              ["get", "category"],
              "ENERGY",
              "#F4C96B",
              "#38BDF8",
            ],
            "circle-opacity": 0.1,
            "circle-blur": 1,
          },
        });
        map.addLayer({
          id: "global-hub-lights",
          type: "circle",
          source: "global-hubs",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 1.3, 5, 2.4],
            "circle-color": [
              "match",
              ["get", "category"],
              "ENERGY",
              "#F4C96B",
              "#38BDF8",
            ],
            "circle-opacity": 0.68,
            "circle-stroke-color": [
              "match",
              ["get", "category"],
              "ENERGY",
              "#FDE7A8",
              "#BAE6FD",
            ],
            "circle-stroke-width": 0.4,
            "circle-stroke-opacity": 0.42,
          },
        });
        map.setLayoutProperty(
          "country-fill",
          "visibility",
          callbacks.current.activeLayers.includes("Geopolitics")
            ? "visible"
            : "none",
        );
        map.setLayoutProperty(
          "country-borders",
          "visibility",
          callbacks.current.activeLayers.includes("Geopolitics")
            ? "visible"
            : "none",
        );
        map.setLayoutProperty(
          "country-hover",
          "visibility",
          callbacks.current.activeLayers.includes("Geopolitics")
            ? "visible"
            : "none",
        );
        map.setLayoutProperty(
          "country-hover-fill",
          "visibility",
          callbacks.current.activeLayers.includes("Geopolitics")
            ? "visible"
            : "none",
        );
        map.setLayoutProperty(
          "maritime-signals",
          "visibility",
          callbacks.current.activeLayers.includes("Maritime")
            ? "visible"
            : "none",
        );
      } catch (error) {
        console.error("Unable to load country boundaries.", error);
      }
    });

    const handleMove = (event: MapMouseEvent) => {
      callbacks.current.onCursorMove(
        event.lngLat.lat,
        event.lngLat.lng,
      );
      if (!map.getLayer("country-borders")) return;
      const feature = map.queryRenderedFeatures(event.point, {
        layers: ["country-fill"],
      })[0];
      map.getCanvas().style.cursor = feature ? "pointer" : "";
      const nextId = feature?.id;
      if (hoveredId.current !== null) {
        map.setFeatureState(
          { source: "countries", id: hoveredId.current },
          { hover: false },
        );
      }
      hoveredId.current =
        typeof nextId === "string" || typeof nextId === "number"
          ? nextId
          : null;
      if (hoveredId.current !== null) {
        map.setFeatureState(
          { source: "countries", id: hoveredId.current },
          { hover: true },
        );
      }
    };

    const handleClick = (event: MapMouseEvent) => {
      if (map.getLayer("maritime-signals")) {
        const chokepointFeature = map.queryRenderedFeatures(event.point, {
          layers: ["maritime-signals"],
        })[0];
        if (chokepointFeature) {
          const id = String(chokepointFeature.properties?.id ?? "");
          const chokepoint = chokepoints.find((point) => point.id === id);
          if (chokepoint) {
            map.flyTo({
              center: chokepoint.coordinates,
              zoom: 6.5,
              pitch: 45,
              duration: 1800,
              essential: true,
            });
            callbacks.current.onChokepointSelect(id);
            return;
          }
        }
      }
      if (!map.getLayer("country-borders")) return;
      const feature = map.queryRenderedFeatures(event.point, {
        layers: ["country-fill"],
      })[0];
      if (!feature) return;
      const properties = (feature.properties ?? {}) as CountryFeatureProperties;
      const name = String(
        properties.ADMIN ?? properties.NAME ?? properties.name ?? "Unknown",
      );
      const iso2 = String(
        properties.ISO_A2 ?? properties["ISO3166-1-Alpha-2"] ?? "",
      );
      const iso3 = String(
        properties.ISO_A3 ??
          properties["ISO3166-1-Alpha-3"] ??
          properties.ADM0_A3 ??
          "",
      );
      if (selectedCountryId.current !== null) {
        map.setFeatureState(
          { source: "countries", id: selectedCountryId.current },
          { selected: false },
        );
      }
      selectedCountryId.current =
        typeof feature.id === "string" || typeof feature.id === "number"
          ? feature.id
          : null;
      if (selectedCountryId.current !== null) {
        map.setFeatureState(
          { source: "countries", id: selectedCountryId.current },
          { selected: true },
        );
      }
      const geometry = feature.geometry;
      const [longitude, latitude] = getFeatureCenter(
        getGeometryCoordinates(geometry),
        [event.lngLat.lng, event.lngLat.lat],
      );
      map.flyTo({
        center: [longitude, latitude],
        zoom: 3.2,
        pitch: 35,
        bearing: map.getBearing() + 8,
        duration: 1800,
        essential: true,
      });
      callbacks.current.onCountrySelect(name, iso2, iso3, [
        longitude,
        latitude,
      ]);
    };

    map.on("mousemove", handleMove);
    map.on("click", handleClick);
    return () => {
      map.off("mousemove", handleMove);
      map.off("click", handleClick);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const geopoliticalVisibility = activeLayers.includes("Geopolitics")
      ? "visible"
      : "none";
    for (const layerId of [
      "country-fill",
      "country-borders",
      "country-hover",
      "country-hover-fill",
    ]) {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, "visibility", geopoliticalVisibility);
      }
    }
    if (map.getLayer("maritime-signals")) {
      const visibility = activeLayers.includes("Maritime")
        ? "visible"
        : "none";
      map.setLayoutProperty("shipping-route-lines", "visibility", visibility);
      map.setLayoutProperty("shipping-route-glow", "visibility", visibility);
      map.setLayoutProperty("maritime-signals", "visibility", visibility);
      map.setLayoutProperty("maritime-labels", "visibility", visibility);
      map.setLayoutProperty("vessel-glow", "visibility", visibility);
      map.setLayoutProperty("vessel-markers", "visibility", visibility);
    }
    const aircraftVisibility = activeLayers.includes("Air Traffic")
      ? "visible"
      : "none";
    for (const layerId of ["aircraft-markers", "aircraft-labels"]) {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, "visibility", aircraftVisibility);
      }
    }
  }, [activeLayers]);

  useEffect(() => {
    const source = mapRef.current?.getSource("vessel-telemetry") as
      | GeoJSONSource
      | undefined;
    source?.setData(vesselFeatures(vessels));
  }, [vessels]);

  useEffect(() => {
    const source = mapRef.current?.getSource("aircraft-telemetry") as
      | GeoJSONSource
      | undefined;
    source?.setData(flightFeatures(flights));
  }, [flights]);

  useEffect(() => {
    if (!flyToRequest || !mapRef.current) return;
    mapRef.current.flyTo({
      center: flyToRequest.center,
      zoom: flyToRequest.zoom,
      pitch: flyToRequest.pitch,
      bearing: mapRef.current.getBearing() + 6,
      duration: 1900,
      essential: true,
    });
  }, [flyToRequest]);

  return (
    <>
      <div ref={mapContainer} className="absolute inset-0 globe-map" />
      {activeLayers.includes("Maritime") && (
        <div
          role="group"
          aria-label="Vessel marker color legend"
          className="absolute right-3 top-14 z-10 grid grid-cols-2 gap-x-3 gap-y-1 border border-[#1F1F1F] bg-[#050505]/95 px-2.5 py-2 font-mono text-[7px] tracking-[0.04em] text-slate-300 shadow-lg lg:right-[390px]"
        >
          {[
            ["#F97316", "CRUDE TANKER"],
            ["#38BDF8", "CONTAINER"],
            ["#10B981", "LNG CARRIER"],
            ["#EAB308", "BULK CARRIER"],
          ].map(([color, label]) => (
            <span key={label} className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
              {label}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
