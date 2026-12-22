import { useEffect, useMemo, useRef, useState } from "react";

type Asset = { symbol: string; name: string; price: number; change: number; live: boolean; prefix?: string; direction?: "up" | "down" };
const initialAssets: Asset[] = [
  { symbol: "NVDA", name: "NVIDIA", price: 142.84, change: 2.48, live: false, prefix: "$" },
  { symbol: "NDX", name: "NASDAQ 100", price: 24182.42, change: 0.82, live: false },
  { symbol: "XAUUSD", name: "GOLD / USD", price: 4382.1, change: 0.34, live: false, prefix: "$" },
  { symbol: "BTCUSDT", name: "BITCOIN", price: 87240, change: -0.12, live: true, prefix: "$" },
  { symbol: "ETHUSDT", name: "ETHEREUM", price: 2940.12, change: 1.12, live: true, prefix: "$" },
  { symbol: "BNBUSDT", name: "BNB", price: 842.19, change: 0.52, live: true, prefix: "$" },
  { symbol: "SOLUSDT", name: "SOLANA", price: 128.42, change: 1.84, live: true, prefix: "$" },
  { symbol: "XRPUSDT", name: "XRP", price: 1.92, change: -0.44, live: true, prefix: "$" },
];
const format = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: value >= 1000 ? 2 : 4, minimumFractionDigits: 2 });


function NexusHome() {
  const [assets, setAssets] = useState(initialAssets);
  const [feed, setFeed] = useState<"demo" | "live">("demo");
  const [feedState, setFeedState] = useState("DEMO DATA · LOCAL");
  const [clock, setClock] = useState("UTC --:--:--");
  const [volume, setVolume] = useState("$84.21B");
  const [volatility, setVolatility] = useState("18.42%");
  const [confidence, setConfidence] = useState("94.82");
  const [stream, setStream] = useState<string[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [search, setSearch] = useState("");
  const [marketFilter, setMarketFilter] = useState<"ALL" | "WATCHLIST" | "CRYPTO" | "TRADITIONAL">("ALL");
  const [watchlist, setWatchlist] = useState<string[]>(["BTCUSDT", "ETHUSDT", "NVDA", "XAUUSD"]);
  const [lastUpdated, setLastUpdated] = useState("DEMO VALUES · NOT LIVE");
  const heroRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const coreCanvasRef = useRef<HTMLCanvasElement>(null);
  const chartRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  useEffect(() => {
    const update = () => setClock("UTC " + new Date().toISOString().slice(11, 19));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (feed === "demo") {
      setFeedState("DEMO DATA · LOCAL");
      setLastUpdated("DEMO VALUES · NOT LIVE");
      return;
    }

    type Quote = { price: number; change?: number; at: number };
    const symbols = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT"];
    const quotes: Record<string, Record<string, Quote>> = {};
    const sockets: WebSocket[] = [];
    const reconnectTimers: number[] = [];
    const heartbeatTimers: number[] = [];
    const retryDelays: number[] = Array(11).fill(1000);
    const opened = new Set<string>();
    const latestTick = new Map<string, number>();
    let active = true;

    const publish = (source: string, symbol: string, rawPrice: unknown, rawChange?: unknown) => {
      if (!active || !symbols.includes(symbol)) return;
      const price = Number(rawPrice);
      const parsedChange = rawChange === undefined ? undefined : Number(rawChange);
      if (!Number.isFinite(price) || price <= 0) return;
      if (!quotes[symbol]) quotes[symbol] = {};
      quotes[symbol][source] = {
        price,
        change: parsedChange !== undefined && Number.isFinite(parsedChange) ? parsedChange : undefined,
        at: Date.now()
      };
      const fresh = Object.entries(quotes[symbol]).filter(([, q]) => Date.now() - q.at < 15000);
      if (!fresh.length) return;
      const sorted = fresh.map(([, q]) => q.price).sort((a, b) => a - b);
      const middle = Math.floor(sorted.length / 2);
      const consensus = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
      const changes = fresh.map(([, q]) => q.change).filter((v): v is number => v !== undefined);
      const change = changes.length ? changes.reduce((sum, value) => sum + value, 0) / changes.length : undefined;
      setAssets(current => current.map(asset => {
        if (asset.symbol !== symbol) return asset;
        const direction = consensus > asset.price ? "up" : consensus < asset.price ? "down" : asset.direction;
        return { ...asset, price: consensus, direction, ...(change === undefined ? {} : { change }), live: true };
      }));
      latestTick.set(source, Date.now());
      setLastUpdated("11-EXCHANGE CONSENSUS · " + new Date().toLocaleTimeString());
    };

    type Provider = { name: string; url: string; onOpen?: (ws: WebSocket) => void; keepAliveMs?: number; keepAlive?: (ws: WebSocket) => void; parse: (raw: any) => void };
    const providers: Provider[] = [
      {
        name: "BINANCE",
        url: "wss://stream.binance.com:9443/stream?streams=" + symbols.map(s => s.toLowerCase() + "@ticker").join("/"),
        parse: (raw: any) => {
          const d = raw?.data;
          if (d?.s && d?.c) publish("BINANCE", d.s, d.c, d.P);
        }
      },
      {
        name: "COINBASE",
        url: "wss://advanced-trade-ws.coinbase.com",
        onOpen: (ws: WebSocket) => ws.send(JSON.stringify({
          type: "subscribe", product_ids: ["BTC-USD","ETH-USD","BNB-USD","SOL-USD","XRP-USD"], channel: "ticker"
        })),
        parse: (raw: any) => {
          for (const event of raw?.events ?? []) for (const t of event?.tickers ?? []) {
            const symbol = String(t.product_id ?? "").replace("-USD", "USDT");
            publish("COINBASE", symbol, t.price);
          }
        }
      },
      {
        name: "KRAKEN",
        url: "wss://ws.kraken.com/v2",
        onOpen: (ws: WebSocket) => ws.send(JSON.stringify({
          method: "subscribe", params: { channel: "ticker", symbol: ["BTC/USD","ETH/USD","BNB/USD","SOL/USD","XRP/USD"], snapshot: true }
        })),
        parse: (raw: any) => {
          if (raw?.channel !== "ticker") return;
          for (const t of raw?.data ?? []) {
            const symbol = String(t.symbol ?? "").replace("/", "").replace("USD", "USDT");
            publish("KRAKEN", symbol, t.last, t.change_pct);
          }
        }
      },
      {
        name: "OKX",
        url: "wss://ws.okx.com:8443/ws/v5/public",
        onOpen: (ws: WebSocket) => ws.send(JSON.stringify({
          op: "subscribe", args: ["BTC-USDT","ETH-USDT","BNB-USDT","SOL-USDT","XRP-USDT"].map(instId => ({ channel: "tickers", instId }))
        })),
        parse: (raw: any) => {
          for (const t of raw?.data ?? []) {
            const symbol = String(t.instId ?? "").replace("-", "");
            const change = Number(t.open24h) > 0 ? (Number(t.last) / Number(t.open24h) - 1) * 100 : undefined;
            publish("OKX", symbol, t.last, change);
          }
        }
      },
      {
        name: "BYBIT",
        url: "wss://stream.bybit.com/v5/public/spot",
        onOpen: (ws: WebSocket) => ws.send(JSON.stringify({
          op: "subscribe", args: symbols.map(s => "tickers." + s)
        })),
        parse: (raw: any) => {
          const t = raw?.data;
          if (raw?.topic?.startsWith("tickers.") && t?.symbol && t?.lastPrice) {
            const change = Number(t.prevPrice24h) > 0 ? (Number(t.lastPrice) / Number(t.prevPrice24h) - 1) * 100 : undefined;
            publish("BYBIT", t.symbol, t.lastPrice, change);
          }
        }
      },
      {
        name: "GATE.IO",
        url: "wss://api.gateio.ws/ws/v4/",
        onOpen: (ws: WebSocket) => ws.send(JSON.stringify({
          time: Math.floor(Date.now() / 1000), channel: "spot.tickers", event: "subscribe",
          payload: symbols.map(s => s.replace("USDT", "_USDT"))
        })),
        parse: (raw: any) => {
          const t = raw?.result;
          if (raw?.channel === "spot.tickers" && raw?.event === "update" && t?.currency_pair && t?.last) {
            const symbol = String(t.currency_pair).replace("_", "");
            publish("GATE.IO", symbol, t.last, t.change_percentage);
          }
        }
      },
      {
        name: "BITGET",
        url: "wss://ws.bitget.com/v2/ws/public",
        onOpen: (ws: WebSocket) => ws.send(JSON.stringify({
          op: "subscribe",
          args: symbols.map(instId => ({ instType: "SPOT", channel: "ticker", instId }))
        })),
        parse: (raw: any) => {
          if (raw?.arg?.channel !== "ticker") return;
          for (const t of raw?.data ?? []) {
            const change = Number(t.open24h) > 0 ? (Number(t.lastPr) / Number(t.open24h) - 1) * 100 : undefined;
            publish("BITGET", t.instId, t.lastPr, change);
          }
        }
      },
      {
        name: "MEXC",
        url: "wss://wbs-api.mexc.com/ws",
        onOpen: (ws: WebSocket) => ws.send(JSON.stringify({
          method: "SUBSCRIPTION",
          params: symbols.map(s => "spot@public.aggre.deals.v3.api.pb@100ms@" + s)
        })),
        parse: (raw: any) => {
          const deals = raw?.publicAggreDeals?.deals ?? raw?.data?.dealsList ?? [];
          const symbol = String(raw?.symbol ?? raw?.s ?? "");
          if (symbol && Array.isArray(deals) && deals.length) {
            publish("MEXC", symbol, deals[deals.length - 1]?.price);
          }
        }
      },
      {
        name: "BITFINEX",
        url: "wss://api-pub.bitfinex.com/ws/2",
        onOpen: (ws: WebSocket) => {
          for (const pair of ["BTCUSD", "ETHUSD", "SOLUSD", "XRPUSD"]) {
            ws.send(JSON.stringify({ event: "subscribe", channel: "ticker", symbol: "t" + pair }));
          }
        },
        parse: (raw: any) => {
          if (!Array.isArray(raw) || !Array.isArray(raw[1]) || raw[1].length < 10) return;
          const pair = String(raw[1][0] ?? "");
          const symbol = pair.replace("USD", "USDT");
          const last = Number(raw[1][6]);
          const change = Number(raw[1][5]) * 100;
          if (symbol && Number.isFinite(last)) publish("BITFINEX", symbol, last, change);
        }
      },
      {
        name: "KUCOIN",
        url: "wss://ws-api-spot.kucoin.com",
        onOpen: (ws: WebSocket) => ws.send(JSON.stringify({
          id: Date.now(),
          type: "subscribe",
          topic: "/market/ticker:" + symbols.map(s => s.replace("USDT", "-USDT")).join(","),
          privateChannel: false,
          response: true
        })),
        parse: (raw: any) => {
          if (raw?.type === "ping") return;
          if (raw?.type !== "message" || !raw?.topic || !raw?.data?.price) return;
          const pair = String(raw.topic).split(":")[1]?.split(",")[0] ?? "";
          const symbol = pair.replace("-", "");
          if (symbol) publish("KUCOIN", symbol, raw.data.price);
        }
      },
      {
        name: "WHITEBIT",
        url: "wss://api.whitebit.com/ws",
        keepAliveMs: 50000,
        onOpen: (ws: WebSocket) => ws.send(JSON.stringify({
          id: 1001,
          method: "marketToday_subscribe",
          params: symbols.map(s => s.replace("USDT", "_USDT"))
        })),
        keepAlive: (ws: WebSocket) => ws.send(JSON.stringify({ id: 0, method: "ping", params: [] })),
        parse: (raw: any) => {
          if (raw?.method !== "marketToday_update" || !Array.isArray(raw?.params)) return;
          const pair = String(raw.params[0] ?? "");
          const ticker = raw.params[1];
          const symbol = pair.replace("_", "");
          const last = Number(ticker?.last);
          const open = Number(ticker?.open);
          const change = open > 0 ? (last / open - 1) * 100 : undefined;
          if (symbol && Number.isFinite(last)) publish("WHITEBIT", symbol, last, change);
        }
      }
    ];

    const connect = (provider: typeof providers[number], index: number) => {
      if (!active || document.hidden) return;
      try {
        const ws = new WebSocket(provider.url);
        sockets[index] = ws;
        ws.onopen = () => {
          if (!active) return;
          opened.add(provider.name);
          retryDelays[index] = 1000;
          provider.onOpen?.(ws);
          if (provider.keepAlive && provider.keepAliveMs) {
            window.clearInterval(heartbeatTimers[index]);
            heartbeatTimers[index] = window.setInterval(() => {
              if (active && ws.readyState === WebSocket.OPEN) provider.keepAlive?.(ws);
            }, provider.keepAliveMs);
          }
          setFeedState("LIVE · " + opened.size + "/11 EXCHANGES CONNECTED");
        };
        ws.onmessage = event => {
          if (!active) return;
          try { provider.parse(JSON.parse(String(event.data))); } catch { /* Ignore malformed provider packets. */ }
        };
        ws.onerror = () => ws.close();
        ws.onclose = () => {
          window.clearInterval(heartbeatTimers[index]);
          opened.delete(provider.name);
          if (active) {
            setFeedState("MULTI-SOURCE · " + opened.size + "/11 CONNECTED · RECONNECTING");
            window.clearTimeout(reconnectTimers[index]);
            reconnectTimers[index] = window.setTimeout(() => connect(provider, index), retryDelays[index]);
            retryDelays[index] = Math.min(retryDelays[index] * 2, 30000);
          }
        };
      } catch {
        if (active) {
          reconnectTimers[index] = window.setTimeout(() => connect(provider, index), retryDelays[index]);
          retryDelays[index] = Math.min(retryDelays[index] * 2, 30000);
        }
      }
    };

    providers.forEach(connect);
    const visibility = () => {
      if (document.hidden) {
        sockets.forEach(ws => ws?.close());
        reconnectTimers.forEach(id => window.clearTimeout(id));
      } else {
        providers.forEach((provider, index) => {
          if (!sockets[index] || sockets[index].readyState === WebSocket.CLOSED) connect(provider, index);
        });
      }
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", visibility);
      reconnectTimers.forEach(id => window.clearTimeout(id));
      heartbeatTimers.forEach(id => window.clearInterval(id));
      sockets.forEach(ws => {
        ws.onclose = null; ws.onerror = null; ws.onmessage = null; ws.close();
      });
    };
  }, [feed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = heroRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, raf = 0, visible = !document.hidden;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = () => {
      const w = host.clientWidth, h = host.clientHeight;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 42; i++) {
        const x = (i * 137.5 + frame * (i % 3 + .12)) % Math.max(1, w);
        const y = (i * 71.7 + Math.sin(frame * .012 + i) * 22) % Math.max(1, h);
        ctx.beginPath(); ctx.arc(x, y, i % 7 === 0 ? 1.4 : .65, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(205,145,255," + (.13 + (i % 5) * .065) + ")"; ctx.fill();
      }
      frame++;
      if (visible && !motion.matches) raf = window.requestAnimationFrame(draw);
    };
    const restart = () => {
      window.cancelAnimationFrame(raf);
      if (visible && !motion.matches) raf = window.requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, host.clientWidth, host.clientHeight);
    };
    const onVisibility = () => { visible = !document.hidden; restart(); };
    resize(); restart();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    motion.addEventListener("change", restart);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", restart);
    };
  }, []);

  useEffect(() => {
    const canvas = coreCanvasRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const points = Array.from({ length: 480 }, (_, i) => {
      const y = 1 - (i / 479) * 2;
      const radius = Math.sqrt(1 - y * y);
      const theta = Math.PI * (3 - Math.sqrt(5)) * i;
      return { x: Math.cos(theta) * radius, y, z: Math.sin(theta) * radius, size: .55 + ((i * 17) % 7) * .12 };
    });
    let angle = 0, raf = 0, visible = !document.hidden, width = 0, height = 0;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
      width = rect.width; height = rect.height;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const radius = Math.min(width, height) * .405;
      const cosine = Math.cos(angle), sine = Math.sin(angle);
      for (const p of points) {
        const x = p.x * cosine - p.z * sine;
        const z = p.x * sine + p.z * cosine;
        const perspective = 3.1 / (3.1 - z * .48);
        const px = width / 2 + x * radius * perspective;
        const py = height / 2 + p.y * radius * perspective;
        const alpha = .28 + ((z + 1) / 2) * .7;
        ctx.beginPath(); ctx.arc(px, py, p.size * perspective, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(221,170,255," + alpha.toFixed(2) + ")";
        ctx.shadowBlur = z > .25 ? 5 : 1;
        ctx.shadowColor = "#b84cff";
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(202,135,255,.5)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(width / 2, height / 2, radius * 1.035, 0, Math.PI * 2); ctx.stroke();
      if (visible && !motion.matches) { angle += .0024; raf = window.requestAnimationFrame(draw); }
    };
    const restart = () => { window.cancelAnimationFrame(raf); draw(); };
    const observer = new ResizeObserver(() => { resize(); restart(); });
    const onVisibility = () => { visible = !document.hidden; restart(); };
    resize(); observer.observe(host); restart();
    document.addEventListener("visibilitychange", onVisibility);
    motion.addEventListener("change", restart);
    return () => {
      window.cancelAnimationFrame(raf); observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", restart);
    };
  }, []);

  useEffect(() => {
    const drawChart = (canvas: HTMLCanvasElement | null, mode: number) => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width, h = rect.height;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(190,145,225,.16)";
      for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(0, h * i / 5); ctx.lineTo(w, h * i / 5); ctx.stroke(); }
      ctx.beginPath();
      for (let i = 0; i < 100; i++) {
        const x = i / 99 * w;
        const value = .5 + Math.sin(i * .11 + mode) * .15 + Math.cos(i * .037 + mode) * .1 + Math.sin(i * .29) * .035;
        const y = h * (1 - value);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = mode === 1 ? "#c56cff" : "#d99aff";
      ctx.lineWidth = 1.4; ctx.stroke();
    };
    const render = () => chartRefs.current.forEach((canvas, index) => drawChart(canvas, index));
    render();
    const observers = chartRefs.current.filter(Boolean).map((canvas) => {
      const observer = new ResizeObserver(render);
      observer.observe(canvas!);
      return observer;
    });
    return () => observers.forEach((observer) => observer.disconnect());
  }, []);
  useEffect(() => {
    let active = true;
    const push = () => {
      if (!active) return;
      const stamp = new Date().toLocaleTimeString();
      const samples = ["SIM / DEPTH SNAPSHOT REFRESHED","SIM / VOLATILITY WINDOW UPDATED","SIM / WATCHLIST CACHE SYNCED","SIM / MARKET PULSE GENERATED"];
      setStream((current) => [`[${stamp}] ${samples[Math.floor(Math.random() * samples.length)]}`, ...current].slice(0, 12));
    };
    push();
    const id = window.setInterval(push, 2400);
    return () => { active = false; window.clearInterval(id); };
  }, []);
  const ticker = useMemo(() => [...assets, ...assets], [assets]);
  const visibleAssets = useMemo(() => assets.filter((asset) => {
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || asset.symbol.toLowerCase().includes(term) || asset.name.toLowerCase().includes(term);
    const crypto = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT"].includes(asset.symbol);
    const matchesFilter = marketFilter === "ALL" || (marketFilter === "WATCHLIST" ? watchlist.includes(asset.symbol) : marketFilter === "CRYPTO" ? crypto : !crypto);
    return matchesSearch && matchesFilter;
  }), [assets, search, marketFilter, watchlist]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedAsset(null);
      if (event.key === "/" && !["INPUT", "TEXTAREA"].includes((event.target as HTMLElement | null)?.tagName ?? "")) {
        event.preventDefault(); document.getElementById("nx-market-search")?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <main className="nx-shell">
      <header className="nx-topbar">
        <a className="nx-brand" href="#top" aria-label="NEXUS home"><span className="nx-mark">N</span><span><b>NEXUS</b><small>GLOBAL MARKET INTELLIGENCE</small></span></a>
        <nav className="nx-nav"><a href="#markets">Markets</a><a href="#analytics">Analytics</a><a href="#flow">Order flow</a></nav>
        <div className="nx-top-status"><span className="nx-live-dot" />{feedState}<time>{clock}</time></div>
      </header>
      <div className="nx-ticker" aria-label="Market ticker"><div className="nx-ticker-track">{ticker.map((asset, i) => <span key={`${asset.symbol}-${i}`}><b>{asset.symbol}</b> {format(asset.price)} <i className={asset.change < 0 ? "is-down" : "is-up"}>{asset.change > 0 ? "+" : ""}{asset.change.toFixed(2)}%</i></span>)}</div></div>
      <section className="nx-hero" id="top" ref={heroRef}>
        
        <div className="nx-hero-shade" />
        <canvas ref={canvasRef} className="nx-particles" aria-hidden="true" />
        <div className="nx-cross nx-cross-h" /><div className="nx-cross nx-cross-v" />
        <div className="nx-hero-meta nx-meta-left">CORE VECTOR<br/><b>X +0.742 / Y -0.184</b><br/>FIELD DENSITY <b>084.2%</b></div>
        <div className="nx-hero-meta nx-meta-right">ORBITAL MODE<br/><b>ACTIVE / 360°</b><br/>CHANNELS <b>08 / 08</b></div>
        <div className="nx-reactor" aria-label="Animated circular market core"><canvas ref={coreCanvasRef} className="nx-core-sphere" aria-hidden="true"/><div className="nx-orbit nx-orbit-a"/><div className="nx-orbit nx-orbit-b"/><div className="nx-orbit nx-orbit-c"/><div className="nx-orbit nx-orbit-d"/><div className="nx-reactor-center"><span>GLOBAL INDEX</span><strong>∞</strong><span>MARKET CORE</span><small>SYNC <b>SIMULATED</b></small></div></div>
        <div className="nx-hero-meta nx-meta-bottom-left">PARTICLE FIELD / <b>ACTIVE</b><br/>RENDER MODE <b>ADAPTIVE</b></div>
        <div className="nx-hero-meta nx-meta-bottom-right">CORE STATUS<br/><b>STABLE / NOMINAL</b><br/>TELEMETRY <b>VISUAL DEMO</b></div>
        <div className="nx-hero-title"><span>THE MARKET, IN MOTION.</span><h1>See the signal<br/>inside the noise.</h1><p>A monochrome command view of global markets, momentum and flow.</p></div>
      </section>
      <section className="nx-metrics" aria-label="Market overview"><Metric label="GLOBAL VOLUME / 24H" value={volume} foot="ILLUSTRATIVE · NOT LIVE"/><Metric label="MARKET VOLATILITY" value={volatility} foot="ILLUSTRATIVE · NOT LIVE"/><Metric label="SIGNAL CONFIDENCE" value={confidence} foot="DEMO SCORE · NOT SIGNAL"/><Metric label="TRACKED INSTRUMENTS" value="08 / 08" foot="MARKET REFERENCES"/></section>
      <section id="markets" className="nx-section">
        <div className="nx-heading"><div><span>MARKET COVERAGE</span><h2>Asset surveillance</h2></div><div className="nx-feed-controls"><button className={feed === "demo" ? "selected" : ""} onClick={() => { setFeed("demo"); setFeedState("DEMO DATA · LOCAL"); setLastUpdated("DEMO VALUES · NOT LIVE"); }}>DEMO FEED</button><button className={feed === "live" ? "selected" : ""} onClick={() => setFeed("live")}>MULTI-EXCHANGE LIVE</button></div></div>
        <div className="nx-market-tools"><label className="nx-search"><span>⌕</span><input id="nx-market-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search instruments or symbols…" aria-label="Search market instruments"/><kbd>/</kbd></label><div className="nx-filter-tabs" aria-label="Filter instruments">{(["ALL", "WATCHLIST", "CRYPTO", "TRADITIONAL"] as const).map((filter) => <button key={filter} className={marketFilter === filter ? "selected" : ""} onClick={() => setMarketFilter(filter)}>{filter}{filter === "WATCHLIST" ? ` · ${watchlist.length}` : ""}</button>)}</div><small className="nx-update-label">{lastUpdated}</small></div>
        <div className="nx-assets">{visibleAssets.map((asset) => <article className="nx-asset nx-asset-interactive" key={asset.symbol} role="button" tabIndex={0} aria-label={`Open ${asset.name} chart`} onClick={() => setSelectedAsset(asset)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedAsset(asset); } }}><button className={`nx-watch-toggle ${watchlist.includes(asset.symbol) ? "active" : ""}`} aria-label={`${watchlist.includes(asset.symbol) ? "Remove from" : "Add to"} watchlist`} title="Toggle watchlist" onClick={(event) => { event.stopPropagation(); setWatchlist((current) => current.includes(asset.symbol) ? current.filter((symbol) => symbol !== asset.symbol) : [...current, asset.symbol]); }}>★</button><div className="nx-asset-top"><span>{asset.symbol}</span><small>{asset.name}</small></div><strong key={asset.price} className={"nx-price-tick " + (asset.direction === "up" ? "tick-up" : asset.direction === "down" ? "tick-down" : "")}>{asset.prefix ?? ""}{format(asset.price)}</strong><div className={asset.change < 0 ? "nx-change is-down" : "nx-change is-up"}>{asset.change > 0 ? "+" : ""}{asset.change.toFixed(2)}% <span>{asset.change >= 0 ? "▲" : "▼"}</span><small>{asset.live && feed === "live" ? "LIVE · STREAM" : "REFERENCE"}</small></div><Sparkline seed={asset.symbol.length + asset.price % 9}/></article>)}</div>
        {visibleAssets.length === 0 && <div className="nx-empty">NO MATCHING INSTRUMENTS / CLEAR SEARCH OR CHANGE FILTER</div>}
        <p className="nx-disclosure">Live mode aggregates public spot ticker streams from up to eleven exchanges: Binance, Coinbase, Kraken, OKX, Bybit, Gate.io, Bitget, MEXC, Bitfinex, KuCoin and WhiteBIT. Coverage varies by exchange and asset; the consensus uses only fresh quotes. NVIDIA, NASDAQ 100 and Gold are reference values until a licensed market-data provider is configured. Updates arrive whenever the exchange publishes a tick; they are not guaranteed to arrive exactly once per second. No account connection or trading is performed.</p>
      </section>
      <section id="analytics" className="nx-section">
        <div className="nx-heading"><div><span>MARKET STRUCTURE</span><h2>Multi-channel analytics</h2></div><small>WINDOW / 100 SAMPLES</small></div>
        <div className="nx-charts"><ChartPanel title="PRICE ACTION / SYNTHETIC" subtitle="INDEX 100.00" canvasRef={(el) => { chartRefs.current[0] = el; }}/><ChartPanel title="VOLUME DISTRIBUTION" subtitle="24H" canvasRef={(el) => { chartRefs.current[1] = el; }}/><ChartPanel title="VOLATILITY ENVELOPE" subtitle="ATR / DEMO" canvasRef={(el) => { chartRefs.current[2] = el; }}/></div>
      </section>
      <section id="flow" className="nx-section nx-flow-section">
        <div className="nx-heading"><div><span>MARKET MICROSTRUCTURE</span><h2>Order flow & telemetry</h2></div><small>SIMULATED ACTIVITY</small></div>
        <div className="nx-flow-grid"><div className="nx-terminal"><div className="nx-panel-head">TRANSACTION STREAM <span>PROCESSING</span></div><div className="nx-stream">{stream.map((row, i) => <div key={`${row}-${i}`}>{row}</div>)}</div></div><div className="nx-terminal"><div className="nx-panel-head">ORDER BOOK DEPTH / BTCUSDT <span>SIMULATED</span></div><OrderBook/></div></div>
      </section>
      {selectedAsset && <InstrumentDetail asset={selectedAsset} feed={feed} onClose={() => setSelectedAsset(null)}/>}
      <footer className="nx-footer"><span>NEXUS / MARKET INTELLIGENCE</span><span>NO EXECUTION · NO TRADING · NO FINANCIAL SIGNALS</span><span>LOCAL TIME IN UTC</span></footer>
    </main>
  );
}

function InstrumentDetail({ asset, feed, onClose }: { asset: Asset; feed: "demo" | "live"; onClose: () => void }) {
  const [timeframe, setTimeframe] = useState("5m");
  const [candles, setCandles] = useState<Array<{ open: number; high: number; low: number; close: number; time: number }>>([]);
  const [status, setStatus] = useState("ILLUSTRATIVE CANDLE DATA");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const crypto = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT"].includes(asset.symbol);
  useEffect(() => {
    let active = true;
    const intervals: Record<string, string> = { "1m": "1m", "5m": "5m", "15m": "15m", "1h": "1h", "4h": "4h", "1d": "1d" };
    const seed = asset.symbol.split("").reduce((n, c) => n + c.charCodeAt(0), 0) + timeframe.length * 31;
    const makeDemo = () => {
      let last = asset.price * .985;
      return Array.from({ length: 72 }, (_, i) => {
        const drift = Math.sin(i * .31 + seed) * .0022 + Math.cos(i * .12 + seed) * .0014 + (asset.change / 10000);
        const open = last, close = Math.max(.0001, open * (1 + drift));
        const high = Math.max(open, close) * (1 + .0008 + ((i + seed) % 5) * .00018);
        const low = Math.min(open, close) * (1 - .0007 - ((i + seed) % 4) * .00016);
        last = close;
        return { open, high, low, close, time: Date.now() - (72 - i) * 300000 };
      });
    };
    const load = async () => {
      if (feed === "live" && crypto) {
        try {
          const response = await fetch(`https://api.binance.com/api/v3/klines?symbol=${asset.symbol}&interval=${intervals[timeframe]}&limit=72`, { cache: "no-store" });
          if (!response.ok) throw new Error("Market endpoint unavailable");
          const rows = await response.json() as Array<[number, string, string, string, string]>;
          if (!active) return;
          setCandles(rows.map((row) => ({ time: row[0], open: Number(row[1]), high: Number(row[2]), low: Number(row[3]), close: Number(row[4]) })));
          setStatus("BINANCE SPOT · LIVE CANDLES");
          return;
        } catch { if (active) setStatus("LIVE CANDLES UNAVAILABLE · DEMO FALLBACK"); }
      }
      if (active) setCandles(makeDemo());
    };
    void load();
    return () => { active = false; };
  }, [asset, feed, timeframe, crypto]);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || candles.length === 0) return;
    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext("2d"); if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width, h = rect.height, pad = { top: 16, right: 66, bottom: 25, left: 8 };
      const cw = w - pad.left - pad.right, ch = h - pad.top - pad.bottom;
      const min = Math.min(...candles.map(c => c.low)), max = Math.max(...candles.map(c => c.high));
      const range = Math.max(max - min, max * .0001), y = (v: number) => pad.top + (max - v) / range * ch;
      ctx.clearRect(0, 0, w, h); ctx.font = "10px ui-monospace, monospace"; ctx.fillStyle = "gray"; ctx.strokeStyle = "dimgray"; ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) { const yy = pad.top + ch * i / 5; ctx.beginPath(); ctx.moveTo(pad.left, yy); ctx.lineTo(w - pad.right + 5, yy); ctx.stroke(); ctx.fillText((max - range * i / 5).toLocaleString("en-US", { maximumFractionDigits: asset.price > 100 ? 2 : 4 }), w - pad.right + 10, yy + 3); }
      for (let i = 0; i < 6; i++) { const xx = pad.left + cw * i / 5; ctx.beginPath(); ctx.moveTo(xx, pad.top); ctx.lineTo(xx, h - pad.bottom); ctx.stroke(); }
      const step = cw / candles.length, body = Math.max(2, Math.min(9, step * .62));
      candles.forEach((c, i) => {
        const x = pad.left + i * step + step / 2, up = c.close >= c.open;
        ctx.strokeStyle = up ? "violet" : "mediumorchid"; ctx.fillStyle = up ? "violet" : "mediumorchid";
        ctx.beginPath(); ctx.moveTo(x, y(c.high)); ctx.lineTo(x, y(c.low)); ctx.stroke();
        const top = y(Math.max(c.open, c.close)), bottom = y(Math.min(c.open, c.close));
        ctx.fillRect(x - body / 2, top, body, Math.max(1.5, bottom - top));
      });
      const last = candles[candles.length - 1].close, yy = y(last);
      ctx.setLineDash([4, 4]); ctx.strokeStyle = "plum"; ctx.beginPath(); ctx.moveTo(pad.left, yy); ctx.lineTo(w - pad.right + 4, yy); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = "violet"; ctx.fillRect(w - pad.right + 7, yy - 10, pad.right - 9, 20); ctx.fillStyle = "black"; ctx.fillText(last.toLocaleString("en-US", { maximumFractionDigits: asset.price > 100 ? 2 : 5 }), w - pad.right + 11, yy + 3);
      ctx.fillStyle = "gray"; ctx.fillText("72 BARS", pad.left, h - 7);
    };
    draw(); const observer = new ResizeObserver(draw); observer.observe(canvas);
    return () => observer.disconnect();
  }, [candles, asset.price]);
  const last = candles[candles.length - 1];
  return <div className="nx-detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="nx-detail" role="dialog" aria-modal="true" aria-label={`${asset.name} instrument chart`}>
      <header className="nx-detail-head"><div><span>INSTRUMENT TERMINAL / 01</span><h2>{asset.symbol}<small> / {asset.name}</small></h2></div><button className="nx-detail-close" onClick={onClose} aria-label="Close instrument chart">×</button></header>
      <div className="nx-detail-quote"><div><span>LAST PRICE</span><strong>{asset.prefix ?? ""}{format(last?.close ?? asset.price)}</strong></div><div><span>24H CHANGE</span><strong className={asset.change < 0 ? "is-down" : "is-up"}>{asset.change > 0 ? "+" : ""}{asset.change.toFixed(2)}%</strong></div><div><span>SESSION HIGH</span><strong>{format(last?.high ?? asset.price)}</strong></div><div><span>SESSION LOW</span><strong>{format(last?.low ?? asset.price)}</strong></div></div>
      <div className="nx-detail-toolbar"><span>{status}</span><div>{["1m", "5m", "15m", "1h", "4h", "1d"].map((t) => <button key={t} className={timeframe === t ? "selected" : ""} onClick={() => setTimeframe(t)}>{t}</button>)}</div></div>
      <div className="nx-detail-chart"><canvas key={timeframe} ref={canvasRef}/></div>
      <div className="nx-detail-foot"><span>OHLC · CANDLESTICK VIEW</span><span>{crypto && feed === "live" ? "PUBLIC EXCHANGE DATA" : "SIMULATED DATA · NOT A QUOTE"}</span></div>
      <p className="nx-detail-note">Chart view is for interface testing and market visualization only. No orders can be placed and this is not investment advice.</p>
    </section>
  </div>;
}

function Metric({ label, value, foot }: { label: string; value: string; foot: string }) { return <div className="nx-metric"><span>{label}</span><strong>{value}</strong><small>{foot}</small></div>; }
function ChartPanel({ title, subtitle, canvasRef }: { title: string; subtitle: string; canvasRef: (el: HTMLCanvasElement | null) => void }) { return <div className="nx-chart"><div className="nx-panel-head">{title}<span>{subtitle}</span></div><canvas ref={canvasRef}/></div>; }
function Sparkline({ seed }: { seed: number }) { const points = Array.from({ length: 28 }, (_, i) => { const y = 20 + Math.sin(i * .34 + seed) * 8 + Math.cos(i * .17 + seed) * 5; return `${i * 100 / 27},${y}`; }).join(" "); return <svg className="nx-spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><polyline points={points} fill="none" className="nx-spark-line" strokeWidth="1.2" vectorEffect="non-scaling-stroke"/></svg>; }
function OrderBook() { const rows = Array.from({ length: 9 }, (_, i) => ({ price: (87240 + (4 - i) * 12.5).toFixed(2), size: (0.14 + ((i * 17) % 31) / 17).toFixed(3), total: (21.4 + i * 8.7).toFixed(1) })); return <div className="nx-book"><div className="nx-book-head"><span>PRICE (USD)</span><span>SIZE</span><span>TOTAL</span></div>{rows.map((row, i) => <div className={i < 4 ? "nx-book-row bid" : "nx-book-row ask"} key={row.price}><span>{row.price}</span><span>{row.size}</span><span>{row.total}K</span></div>)}</div>; }

export default function NexusApp() { return <NexusHome />; }
