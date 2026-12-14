"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Layers2 } from "lucide-react";
import AirTrafficPanel from "@/components/hud/AirTrafficPanel";
import CryptoDerivativesView from "@/components/hud/CryptoDerivativesView";
import EconomicCalendarView from "@/components/hud/EconomicCalendarView";
import GlobalFeed from "@/components/hud/GlobalFeed";
import GuideBookModal from "@/components/hud/GuideBookModal";
import HeaderBar from "@/components/hud/HeaderBar";
import IntelligenceDrawer from "@/components/hud/IntelligenceDrawer";
import MaritimeDrawer from "@/components/hud/MaritimeDrawer";
import MarketsPanel from "@/components/hud/MarketsPanel";
import MarketsMacroView from "@/components/hud/MarketsMacroView";
import MacroCatalystStrip from "@/components/hud/MacroCatalystStrip";
import QuantLabView from "@/components/hud/QuantLabView";
import QuantumReadinessView from "@/components/hud/QuantumReadinessView";
import TelemetryBar from "@/components/hud/TelemetryBar";
import WhaleTrackerView from "@/components/hud/WhaleTrackerView";
import MapViewport from "@/components/map/MapViewport";
import {
  getLiveFlights,
  getCountryProfileLive,
  getDigitrafficVessels,
  getMaritimeSnapshot,
  getMarketQuotes,
  getNewsFeed,
  getPredictionMarkets,
  getWhaleTransactions,
  searchLocation,
} from "@/services/clientFeeds";
import { chokepoints } from "@/services/maritime";
import { getCountryProfile } from "@/services/intelligence";
import type {
  Chokepoint,
  CountryProfile,
  FeedResponse,
  FlightResponse,
  FlightTelemetry,
  FlyToRequest,
  MapLayer,
  MarketQuote,
  NewsFeedCategory,
  NewsItem,
  PredictionMarket,
  TerminalMode,
  TrackedWallet,
  VesselTelemetry,
  WhaleTransaction,
} from "@/types/intelligence";
import type { DashboardTab } from "@/components/hud/HeaderBar";

export default function Home() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("GLOBE RADAR");
  const [guideBookOpen, setGuideBookOpen] = useState(false);
  const [activeLayers, setActiveLayers] = useState<MapLayer[]>([
    "Geopolitics",
    "Maritime",
    "Markets",
  ]);
  const [mode, setMode] = useState<TerminalMode>("Geopolitics");
  const [profile, setProfile] = useState<CountryProfile | null>(null);
  const [profileNotice, setProfileNotice] = useState<string>();
  const [globalBriefs, setGlobalBriefs] = useState<NewsItem[]>([]);
  const [countryBriefs, setCountryBriefs] = useState<NewsItem[]>([]);
  const [selectedBrief, setSelectedBrief] = useState<NewsItem | null>(null);
  const [selectedGlobalId, setSelectedGlobalId] = useState<string | null>(null);
  const [flyToRequest, setFlyToRequest] = useState<FlyToRequest | null>(null);
  const [cursor, setCursor] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [globalNewsSource, setGlobalNewsSource] = useState("GDELT DOC API");
  const [globalNewsLive, setGlobalNewsLive] = useState(false);
  const [globalNewsNotice, setGlobalNewsNotice] = useState<string>();
  const [globalNewsRefreshing, setGlobalNewsRefreshing] = useState(false);
  const [countryNewsSource, setCountryNewsSource] = useState("GDELT DOC API");
  const [countryNewsLive, setCountryNewsLive] = useState(false);
  const [countryNewsNotice, setCountryNewsNotice] = useState<string>();
  const [quotes, setQuotes] = useState<MarketQuote[]>([]);
  const [marketSource, setMarketSource] = useState("YAHOO FINANCE");
  const [marketLive, setMarketLive] = useState(false);
  const [marketNotice, setMarketNotice] = useState<string>();
  const [predictions, setPredictions] = useState<PredictionMarket[]>([]);
  const [predictionSource, setPredictionSource] = useState("KALSHI PUBLIC MARKETS");
  const [predictionLive, setPredictionLive] = useState(false);
  const [predictionNotice, setPredictionNotice] = useState<string>();
  const [whaleTransactions, setWhaleTransactions] = useState<WhaleTransaction[]>([]);
  const [whaleWallets, setWhaleWallets] = useState<TrackedWallet[]>([]);
  const [whaleBtcUsd, setWhaleBtcUsd] = useState<number | null>(null);
  const [whaleLive, setWhaleLive] = useState(false);
  const [whaleSource, setWhaleSource] = useState("BLOCKCHAIN PROVIDERS");
  const [whaleNotice, setWhaleNotice] = useState<string>();
  const [chokepointData, setChokepointData] = useState<Chokepoint[]>(chokepoints);
  const [vessels, setVessels] = useState<VesselTelemetry[]>([]);
  const [digitrafficVessels, setDigitrafficVessels] = useState<VesselTelemetry[]>([]);
  const [digitrafficLive, setDigitrafficLive] = useState(false);
  const [digitrafficNotice, setDigitrafficNotice] = useState("Waiting for Digitraffic AIS.");
  const [maritimeLive, setMaritimeLive] = useState(false);
  const [maritimeNotice, setMaritimeNotice] = useState("Waiting for live AISStream positions.");
  const [maritimeNews, setMaritimeNews] = useState<NewsItem[]>([]);
  const [maritimeNewsLive, setMaritimeNewsLive] = useState(false);
  const [maritimeNewsNotice, setMaritimeNewsNotice] = useState<string>();
  const [selectedChokepointId, setSelectedChokepointId] = useState("malacca");
  const [flights, setFlights] = useState<FlightTelemetry[]>([]);
  const [flightLive, setFlightLive] = useState(false);
  const [flightStale, setFlightStale] = useState(false);
  const [flightSimulated, setFlightSimulated] = useState(false);
  const [flightSource, setFlightSource] = useState("ADSB.LOL");
  const [flightNotice, setFlightNotice] = useState<string>();
  const countryRequest = useRef<AbortController | null>(null);
  const globalNewsRefreshRequest = useRef<AbortController | null>(null);
  const globalNewsCategory = useRef<NewsFeedCategory | "ALL">("ALL");

  const selectedChokepoint = useMemo(
    () =>
      chokepointData.find((point) => point.id === selectedChokepointId) ??
      chokepointData[0],
    [chokepointData, selectedChokepointId],
  );
  const selectedChokepointName = selectedChokepoint?.name;
  const airTrafficEnabled = activeLayers.includes("Air Traffic");
  const mapVessels = useMemo(
    () => {
      const observedMmsi = new Set(vessels.map((vessel) => vessel.id));
      const regionalVessels = digitrafficVessels.filter((vessel) =>
        !observedMmsi.has(vessel.id.replace(/^DIGITRAFFIC-/, "")),
      );
      return [...vessels, ...regionalVessels];
    },
    [digitrafficVessels, vessels],
  );

  const refreshGlobalNews = useCallback(async () => {
    if (globalNewsRefreshRequest.current) return;
    const controller = new AbortController();
    globalNewsRefreshRequest.current = controller;
    setGlobalNewsRefreshing(true);
    try {
      const data = await getNewsFeed(
        undefined,
        controller.signal,
        undefined,
        true,
        globalNewsCategory.current === "ALL" ? undefined : globalNewsCategory.current,
      );
      setGlobalBriefs(data.items);
      setGlobalNewsSource(data.source);
      setGlobalNewsLive(data.live);
      setGlobalNewsNotice(data.notice);
    } catch (error) {
      if (controller.signal.aborted) return;
      setGlobalNewsLive(false);
      setGlobalNewsNotice(
        error instanceof Error ? error.message : "Unable to refresh global news.",
      );
    } finally {
      if (globalNewsRefreshRequest.current === controller) {
        globalNewsRefreshRequest.current = null;
        setGlobalNewsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    let controller: AbortController | null = null;
    const refreshWhales = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const data = await getWhaleTransactions(request.signal);
        if (!active) return;
        setWhaleTransactions(data.transactions);
        setWhaleWallets(data.wallets);
        setWhaleBtcUsd(data.btcUsd);
        setWhaleLive(data.live);
        setWhaleSource(data.source);
        setWhaleNotice(data.notice);
      } catch (error) {
        if (!active || request.signal.aborted) return;
        setWhaleLive(false);
        setWhaleSource("BLOCKCHAIN PROVIDERS UNAVAILABLE");
        setWhaleNotice(
          error instanceof Error ? error.message : "Unable to load public whale transactions.",
        );
      }
    };
    void refreshWhales();
    const timer = window.setInterval(() => void refreshWhales(), 45_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      controller?.abort();
    };
  }, []);

  const loadGlobalNewsCategory = useCallback(async (
    category: NewsFeedCategory | "ALL",
  ) => {
    globalNewsCategory.current = category;
    globalNewsRefreshRequest.current?.abort();
    const controller = new AbortController();
    globalNewsRefreshRequest.current = controller;
    setGlobalNewsRefreshing(true);
    try {
      const data = await getNewsFeed(
        undefined,
        controller.signal,
        undefined,
        false,
        category === "ALL" ? undefined : category,
      );
      setGlobalBriefs(data.items);
      setGlobalNewsSource(data.source);
      setGlobalNewsLive(data.live);
      setGlobalNewsNotice(data.notice);
    } catch (error) {
      if (controller.signal.aborted) return;
      setGlobalBriefs([]);
      setGlobalNewsLive(false);
      setGlobalNewsNotice(
        error instanceof Error ? error.message : "Unable to load this news category.",
      );
    } finally {
      if (globalNewsRefreshRequest.current === controller) {
        globalNewsRefreshRequest.current = null;
        setGlobalNewsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const controllers = new Set<AbortController>();

    const refresh = async <T,>(
      load: (signal: AbortSignal) => Promise<T>,
      onData: (data: T) => void,
      onError: (error: unknown) => void,
    ) => {
      const controller = new AbortController();
      controllers.add(controller);
      try {
        const data = await load(controller.signal);
        if (active) onData(data);
      } catch (error) {
        if (active && !controller.signal.aborted) onError(error);
      } finally {
        controllers.delete(controller);
      }
    };

    const loadFeeds = () => {
      const requestedCategory = globalNewsCategory.current;
      void refresh(
        (signal) => getNewsFeed(
          undefined,
          signal,
          undefined,
          false,
          requestedCategory === "ALL" ? undefined : requestedCategory,
        ),
        (data) => {
          if (globalNewsCategory.current !== requestedCategory) return;
          setGlobalBriefs(data.items);
          setGlobalNewsSource(data.source);
          setGlobalNewsLive(data.live);
          setGlobalNewsNotice(data.notice);
        },
        (error) => {
          if (globalNewsCategory.current !== requestedCategory) return;
          setGlobalBriefs([]);
          setGlobalNewsSource("UNAVAILABLE");
          setGlobalNewsLive(false);
          setGlobalNewsNotice(
            error instanceof Error ? error.message : "Global news feed unavailable.",
          );
        },
      );
      void refresh(
        getMarketQuotes,
        (data) => {
          setQuotes(data.quotes);
          setMarketSource(data.source);
          setMarketLive(data.live);
          setMarketNotice(data.notice);
        },
        (error) => {
          setQuotes([]);
          setMarketLive(false);
          setMarketNotice(
            error instanceof Error ? error.message : "Market quote feed unavailable.",
          );
        },
      );
      void refresh(
        getPredictionMarkets,
        (data) => {
          setPredictions(data.predictions);
          setPredictionSource(data.source);
          setPredictionLive(data.live);
          setPredictionNotice(data.notice);
        },
        (error) => {
          setPredictions([]);
          setPredictionSource("UNAVAILABLE");
          setPredictionLive(false);
          setPredictionNotice(
            error instanceof Error
              ? error.message
              : "Prediction market feed unavailable.",
          );
        },
      );
      void refresh(
        getMaritimeSnapshot,
        (data) => {
          setChokepointData(data.chokepoints);
          setVessels(data.vessels);
          setMaritimeLive(data.liveAisConnected);
          setMaritimeNotice(data.notice);
        },
        (error) => {
          setChokepointData(chokepoints);
          setVessels([]);
          setMaritimeLive(false);
          setMaritimeNotice(
            error instanceof Error
              ? error.message
              : "Maritime telemetry endpoint unavailable.",
          );
        },
      );
    };

    loadFeeds();
    const refreshTimer = window.setInterval(loadFeeds, 5 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(refreshTimer);
      controllers.forEach((controller) => controller.abort());
      globalNewsRefreshRequest.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (mode !== "Maritime") return;
    let active = true;
    let controller: AbortController | null = null;
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const data = await getMaritimeSnapshot(controller.signal);
        if (!active) return;
        setChokepointData(data.chokepoints);
        setVessels(data.vessels);
        setMaritimeLive(data.liveAisConnected);
        setMaritimeNotice(data.notice);
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        setChokepointData(chokepoints);
        setVessels([]);
        setMaritimeLive(false);
        setMaritimeNotice(
          error instanceof Error ? error.message : "Live AIS data unavailable.",
        );
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      controller?.abort();
    };
  }, [mode]);

  useEffect(() => {
    if (activeTab !== "GLOBE RADAR" && activeTab !== "MARITIME INTEL") return;
    let active = true;
    let controller: AbortController | null = null;
    const refresh = async () => {
      controller?.abort();
      const request = new AbortController();
      controller = request;
      try {
        const data = await getDigitrafficVessels(request.signal);
        if (!active) return;
        setDigitrafficVessels(data.vessels);
        setDigitrafficLive(data.live);
        setDigitrafficNotice(data.notice ?? "");
      } catch (error) {
        if (!active || request.signal.aborted) return;
        setDigitrafficVessels([]);
        setDigitrafficLive(false);
        setDigitrafficNotice(
          error instanceof Error ? error.message : "Digitraffic AIS is unavailable.",
        );
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 120_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      controller?.abort();
    };
  }, [activeTab]);

  useEffect(() => {
    if (!airTrafficEnabled) {
      setFlights([]);
      setFlightLive(false);
      setFlightStale(false);
      setFlightSimulated(false);
      return;
    }
    let active = true;
    let controller: AbortController | null = null;
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const data: FlightResponse = await getLiveFlights(controller.signal);
        if (!active) return;
        setFlights(data.flights);
        setFlightLive(data.live);
        setFlightStale(data.stale);
        setFlightSimulated(data.simulated);
        setFlightSource(data.source);
        setFlightNotice(data.notice);
      } catch (error) {
        if (!active || controller.signal.aborted) return;
        setFlights([]);
        setFlightLive(false);
        setFlightStale(false);
        setFlightSimulated(false);
        setFlightSource("ADSB.LOL");
        setFlightNotice(
          error instanceof Error
            ? error.message
            : "Live ADSB.lol flight data unavailable.",
        );
      }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
      controller?.abort();
    };
  }, [airTrafficEnabled]);

  useEffect(() => {
    if (mode !== "Maritime" || !selectedChokepointName) return;
    let active = true;
    const controller = new AbortController();
    void getNewsFeed(undefined, controller.signal, selectedChokepointName)
      .then((data) => {
        if (!active) return;
        setMaritimeNews(data.items);
        setMaritimeNewsLive(data.live);
        setMaritimeNewsNotice(data.notice);
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) return;
        setMaritimeNews([]);
        setMaritimeNewsLive(false);
        setMaritimeNewsNotice(
          error instanceof Error
            ? error.message
            : "Live maritime news unavailable.",
        );
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [mode, selectedChokepointName]);

  const loadCountryIntel = useCallback(async (
    name: string,
    iso2: string,
    iso3: string,
    location?: [number, number],
  ) => {
    countryRequest.current?.abort();
    const controller = new AbortController();
    countryRequest.current = controller;
    const nextProfile = getCountryProfile(name, iso2, iso3);
    setProfile(nextProfile);
    setProfileNotice(undefined);
    setCountryBriefs([]);
    setCountryNewsSource("GDELT DOC API");
    setCountryNewsLive(false);
    setCountryNewsNotice(undefined);
    setSelectedBrief(null);
    setSelectedGlobalId(null);
    void getCountryProfileLive(name, iso2, iso3, controller.signal)
      .then((countryProfile) => {
        if (controller.signal.aborted) return;
        setProfile(countryProfile);
        setProfileNotice(undefined);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setProfile({
          ...nextProfile,
          capital: "Unavailable",
          region: "Unavailable",
          population: "Unavailable",
          summary: "REST Countries could not return metadata for this selection.",
        });
        setProfileNotice(
          error instanceof Error
            ? error.message
            : `Unable to load country profile for ${name}.`,
        );
      });
    try {
      const data: FeedResponse = await getNewsFeed(name, controller.signal);
      if (controller.signal.aborted) return;
      setCountryBriefs(
        data.items.map((item) => ({
          ...item,
          countryName: name,
          iso2: iso2 || item.iso2,
          location: location ?? item.location,
        })),
      );
      setCountryNewsSource(data.source);
      setCountryNewsLive(data.live);
      setCountryNewsNotice(data.notice);
    } catch (error) {
      if (controller.signal.aborted) return;
      setCountryBriefs([]);
      setCountryNewsSource("UNAVAILABLE");
      setCountryNewsLive(false);
      setCountryNewsNotice(
        error instanceof Error
          ? error.message
          : `Unable to load current intelligence for ${name}.`,
      );
    }
  }, []);

  const handleCountrySelect = (
    name: string,
    iso2: string,
    iso3: string,
    center: [number, number],
  ) => {
    setActiveTab("GLOBE RADAR");
    setMode("Geopolitics");
    void loadCountryIntel(name, iso2, iso3, center);
  };

  const handleModeSelect = (nextMode: TerminalMode) => {
    countryRequest.current?.abort();
    if (nextMode === "Air Traffic") {
      if (airTrafficEnabled) {
        setActiveLayers((current) =>
          current.filter((layer) => layer !== "Air Traffic"),
        );
        if (mode === "Air Traffic") setMode("Geopolitics");
        return;
      }
      setMode(nextMode);
      setActiveLayers((current) => [...current, "Air Traffic"]);
      return;
    }
    setMode(nextMode);
    setProfile(null);
    setProfileNotice(undefined);
    setSelectedBrief(null);
    setSelectedGlobalId(null);
    if (!activeLayers.includes(nextMode)) {
      setActiveLayers((current) => [...current, nextMode]);
    }
    if (nextMode === "Maritime" && selectedChokepoint) {
      setFlyToRequest({
        center: selectedChokepoint.coordinates,
        zoom: 6.5,
        pitch: 45,
      });
    }
  };

  const handleTabSelect = (tab: DashboardTab) => {
    setActiveTab(tab);
    if (tab === "GLOBE RADAR") setMode("Geopolitics");
    if (tab === "MARITIME INTEL") setMode("Maritime");
  };

  const handleChokepointSelect = (id: string) => {
    countryRequest.current?.abort();
    const point = chokepointData.find((entry) => entry.id === id);
    if (!point) return;
    setMode("Maritime");
    setSelectedChokepointId(id);
    setProfile(null);
    setProfileNotice(undefined);
    if (!activeLayers.includes("Maritime")) {
      setActiveLayers((current) => [...current, "Maritime"]);
    }
  };

  const handleSearch = async (query: string) => {
    const instrument = quotes.find(
      (quote) =>
        quote.symbol.toLowerCase() === query.toLowerCase() ||
        quote.name.toLowerCase() === query.toLowerCase(),
    );
    if (instrument || ["CL=F", "BZ=F", "GC=F", "^GSPC", "DX-Y.NYB", "BTC-USD"].includes(query.toUpperCase())) {
      setActiveTab("MARKETS & MACRO");
      handleModeSelect("Markets");
      return;
    }

    const result = await searchLocation(query);
    setActiveTab(result.kind === "CHOKEPOINT" ? "MARITIME INTEL" : "GLOBE RADAR");
    setProfile(null);
    setProfileNotice(undefined);
    setSelectedBrief(null);
    setSelectedGlobalId(null);
    if (result.kind === "CHOKEPOINT") {
      const point = chokepointData.find(
        (entry) => entry.name.toLowerCase() === result.label.toLowerCase(),
      );
      if (point) {
        handleChokepointSelect(point.id);
        setFlyToRequest({ center: point.coordinates, zoom: 6.5, pitch: 45 });
        return;
      }
    }
    setFlyToRequest({
      center: [result.longitude, result.latitude],
      zoom: result.kind === "COUNTRY" ? 3.5 : 6,
      pitch: result.kind === "COUNTRY" ? 35 : 40,
    });
    if (result.kind === "COUNTRY") {
      setMode("Geopolitics");
      await loadCountryIntel(result.label, result.iso2 ?? "", "", [
        result.longitude,
        result.latitude,
      ]);
    }
  };

  const selectedCountryBriefs = selectedBrief
    ? [
        selectedBrief,
        ...countryBriefs.filter((item) => item.id !== selectedBrief.id),
      ]
    : countryBriefs;
  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#000000] text-slate-200">
      {(activeTab === "GLOBE RADAR" || activeTab === "MARITIME INTEL") && <>
      <MapViewport
        onCountrySelect={handleCountrySelect}
        onChokepointSelect={handleChokepointSelect}
        flyToRequest={flyToRequest}
        onCursorMove={(latitude, longitude) => setCursor({ latitude, longitude })}
        activeLayers={activeLayers}
        vessels={mapVessels}
        flights={
          flightLive || flightStale || flightSimulated ? flights : []
        }
      />
      <div className="map-vignette pointer-events-none absolute inset-0 z-[2]" />
      <div className="map-atmosphere pointer-events-none absolute inset-0 z-[3]" />
      <div className="map-starfield pointer-events-none absolute inset-0 z-[4]" />
      <div className="map-radar-rings pointer-events-none absolute inset-0 z-[4]" />
      <div
        aria-hidden="true"
        className="map-tactical-overlay pointer-events-none absolute inset-0 z-[5]"
      >
        <div className="map-orbital-reticle" />
        <div className="map-degree-scale map-degree-scale--top" />
        <div className="map-degree-scale map-degree-scale--bottom" />
        <div className="map-degree-scale map-degree-scale--left" />
        <div className="map-degree-scale map-degree-scale--right" />
        <span className="map-orbital-corner map-orbital-corner--nw">
          <b>+</b> 090° / 000°
        </span>
        <span className="map-orbital-corner map-orbital-corner--ne">
          090° / 090° <b>+</b>
        </span>
        <span className="map-orbital-corner map-orbital-corner--sw">
          <b>+</b> 270° / 180°
        </span>
        <span className="map-orbital-corner map-orbital-corner--se">
          270° / 270° <b>+</b>
        </span>
      </div>
      </>}
      <HeaderBar
        activeTab={activeTab}
        onSelectTab={handleTabSelect}
        airTrafficEnabled={airTrafficEnabled}
        quotes={quotes}
        onSelectMode={handleModeSelect}
        onSearch={handleSearch}
        onOpenGuide={() => setGuideBookOpen(true)}
      />
      {guideBookOpen && <GuideBookModal onClose={() => setGuideBookOpen(false)} />}
      {activeTab === "GLOBE RADAR" && (
        <div className="absolute left-1/2 top-[84px] z-20 w-[min(520px,calc(100vw-24px))] -translate-x-1/2">
          <MacroCatalystStrip />
        </div>
      )}
      {activeTab === "NEWS TERMINAL" && (
        <div className="absolute inset-x-0 bottom-[42px] top-20 z-10 grid min-h-0 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] md:grid-cols-[minmax(280px,40%)_minmax(0,1fr)] md:grid-rows-1">
          <GlobalFeed
            items={globalBriefs}
            selectedId={selectedGlobalId}
            onSelect={(item) => {
              setSelectedGlobalId(item.id);
              setSelectedBrief(item);
            }}
            predictions={predictions}
            source={globalNewsSource}
            degraded={!globalNewsLive}
            predictionSource={predictionSource}
            predictionDegraded={!predictionLive}
            onRefreshNews={() => void refreshGlobalNews()}
            onCategoryChange={(category) => void loadGlobalNewsCategory(category)}
            refreshingNews={globalNewsRefreshing}
            layout="terminal"
            notice={globalNewsNotice}
          />
          <IntelligenceDrawer
            profile={null}
            items={globalBriefs}
            selectedBrief={selectedBrief}
            source={globalNewsSource}
            degraded={!globalNewsLive}
            onSelectBrief={setSelectedBrief}
            onClose={() => setSelectedBrief(null)}
            layout="terminal"
          />
        </div>
      )}
      {activeTab === "GLOBE RADAR" && mode === "Geopolitics" && (
        <IntelligenceDrawer
          profile={profile}
          profileNotice={profileNotice}
          items={selectedCountryBriefs}
          selectedBrief={selectedBrief}
          source={countryNewsSource}
          degraded={!countryNewsLive}
          notice={countryNewsNotice}
          onSelectBrief={setSelectedBrief}
          onClose={() => {
            countryRequest.current?.abort();
            setProfile(null);
            setProfileNotice(undefined);
            setSelectedBrief(null);
            setSelectedGlobalId(null);
          }}
        />
      )}
      {activeTab === "GLOBE RADAR" && mode === "Maritime" && selectedChokepoint && (
        <MaritimeDrawer
          chokepoints={chokepointData}
          selected={selectedChokepoint}
          vesselCount={vessels.length}
          live={maritimeLive}
          notice={maritimeNotice}
          news={maritimeNews}
          newsLive={maritimeNewsLive}
          newsNotice={maritimeNewsNotice}
          regionalAisCount={digitrafficVessels.length}
          regionalAisLive={digitrafficLive}
          regionalAisNotice={digitrafficNotice}
          onSelect={(id) => {
            handleChokepointSelect(id);
            const point = chokepointData.find((entry) => entry.id === id);
            if (point) {
              setFlyToRequest({
                center: point.coordinates,
                zoom: 6.5,
                pitch: 45,
              });
            }
          }}
          onClose={() => setMode("Geopolitics")}
        />
      )}
      {activeTab === "GLOBE RADAR" && mode === "Markets" && (
        <MarketsPanel
          quotes={quotes}
          source={marketSource}
          live={marketLive}
          notice={marketNotice}
          onClose={() => setMode("Geopolitics")}
        />
      )}
      {activeTab === "MARKETS & MACRO" && (
        <MarketsMacroView
            quotes={quotes}
            source={marketSource}
            live={marketLive}
            notice={marketNotice}
            predictions={predictions}
            predictionSource={predictionSource}
            predictionNotice={predictionNotice}
          />
      )}
      {activeTab === "WHALE TRACKER" && (
        <WhaleTrackerView
          transactions={whaleTransactions}
          wallets={whaleWallets}
          btcUsd={whaleBtcUsd}
          live={whaleLive}
          source={whaleSource}
          notice={whaleNotice}
        />
      )}
      {activeTab === "ECONOMIC CALENDAR" && <EconomicCalendarView />}
      {activeTab === "CRYPTO DERIVATIVES" && <CryptoDerivativesView />}
      {activeTab === "QUANT LAB" && <QuantLabView />}
      {activeTab === "QUANTUM READINESS" && <QuantumReadinessView />}
      {activeTab === "MARITIME INTEL" && selectedChokepoint && (
        <section className="absolute inset-x-4 bottom-[50px] top-[84px] z-10 min-h-0 md:inset-x-auto md:right-5 md:w-[390px]">
          <MaritimeDrawer
            chokepoints={chokepointData}
            selected={selectedChokepoint}
            vesselCount={vessels.length}
            live={maritimeLive}
            notice={maritimeNotice}
            news={maritimeNews}
            newsLive={maritimeNewsLive}
            newsNotice={maritimeNewsNotice}
            regionalAisCount={digitrafficVessels.length}
            regionalAisLive={digitrafficLive}
            regionalAisNotice={digitrafficNotice}
            onSelect={(id) => {
              const point = chokepointData.find((entry) => entry.id === id);
              setSelectedChokepointId(id);
              if (point) setFlyToRequest({ center: point.coordinates, zoom: 6.5, pitch: 45 });
            }}
            onClose={() => setActiveTab("GLOBE RADAR")}
            layout="dashboard"
          />
        </section>
      )}
      {activeTab === "GLOBE RADAR" && mode === "Air Traffic" && (
        <AirTrafficPanel
          flights={flights}
          live={flightLive}
          stale={flightStale}
          simulated={flightSimulated}
          source={flightSource}
          notice={flightNotice}
          onClose={() => setMode("Geopolitics")}
        />
      )}
      {activeTab === "GLOBE RADAR" && predictionNotice && mode === "Markets" && (
        <div className="absolute bottom-12 left-3 z-10 max-w-[340px] border border-amber-400/20 bg-[#050505]/95 px-2.5 py-1.5 font-mono text-[8px] text-amber-200/80 md:left-5">
          {predictionNotice}
        </div>
      )}
      <TelemetryBar
        latitude={cursor?.latitude ?? null}
        longitude={cursor?.longitude ?? null}
        quotes={quotes}
      />
      {activeTab === "GLOBE RADAR" && (
        <div className="pointer-events-none absolute bottom-12 right-5 z-10 hidden items-center gap-1.5 font-mono text-[8px] tracking-[0.1em] text-slate-500 xl:flex">
          <Layers2 size={12} />
          {activeLayers.length.toString().padStart(2, "0")} LAYERS ACTIVE
        </div>
      )}
    </main>
  );
}
