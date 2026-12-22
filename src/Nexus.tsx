import { useEffect, useMemo, useRef, useState } from "react";

type Asset = { symbol: string; name: string; price: number; change: number; live: boolean; prefix?: string };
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
    let active = true;
    const load = async () => {
      setFeedState("CONNECTING · BINANCE");
      try {
        const symbols = encodeURIComponent(JSON.stringify(["BTCUSDT","ETHUSDT","BNBUSDT","SOLUSDT","XRPUSDT"]));
        const response = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbols=${symbols}`, { cache: "no-store" });
        if (!response.ok) throw new Error(`Exchange returned ${response.status}`);
        const rows = await response.json() as Array<{symbol:string;lastPrice:string;priceChangePercent:string}>;
        if (!active || !Array.isArray(rows)) return;
        setAssets((current) => current.map((asset) => {
          const row = rows.find((item) => item.symbol === asset.symbol);
          return row ? { ...asset, price: Number(row.lastPrice), change: Number(row.priceChangePercent) } : asset;
        }));
        setFeedState("LIVE · BINANCE SPOT");
        setLastUpdated("LIVE DATA · " + new Date().toLocaleTimeString());
      } catch {
        if (active) { setFeedState("LIVE FEED · OFFLINE"); setLastUpdated("CONNECTION FAILED · CHECK NETWORK"); }
      }
    };
    void load();
    const id = window.setInterval(load, 30000);
    return () => { active = false; window.clearInterval(id); };
  }, [feed]);
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = heroRef.current;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, raf = 0, visible = !document.hidden;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      canvas.style.width = rect.width + "px";
      canvas.style.height = rect.height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = () => {
      if (!visible || reduceMotion.matches) return;
      const w = host.clientWidth, h = host.clientHeight;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 48; i++) {
        const x = (i * 137.5 + frame * (i % 3 + 0.12)) % Math.max(1, w);
        const y = (i * 71.7 + Math.sin(frame * 0.012 + i) * 22) % Math.max(1, h);
        ctx.beginPath();
        ctx.arc(x, y, i % 7 === 0 ? 1.5 : 0.7, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(205,145,255," + (0.13 + (i % 5) * 0.065) + ")";
        ctx.fill();
      }
      frame++;
      raf = window.requestAnimationFrame(draw);
    };
    const restart = () => {
      window.cancelAnimationFrame(raf);
      if (visible && !reduceMotion.matches) raf = window.requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, host.clientWidth, host.clientHeight);
    };
    const onVisibility = () => { visible = !document.hidden; restart(); };
    resize(); restart();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", resize);
    reduceMotion.addEventListener("change", restart);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", resize);
      reduceMotion.removeEventListener("change", restart);
    };
  }, []);
  useEffect(() => {
    const canvas = coreCanvasRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !ctx) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const points = Array.from({ length: 620 }, (_, i) => {
      const y = 1 - (i / 619) * 2;
      const radius = Math.sqrt(1 - y * y);
      const angle = Math.PI * (3 - Math.sqrt(5)) * i;
      return { x: Math.cos(angle) * radius, y, z: Math.sin(angle) * radius, size: 0.55 + ((i * 17) % 7) * 0.13 };
    });
    let angle = 0, raf = 0, visible = !document.hidden, width = 0, height = 0;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = rect.width; height = rect.height;
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const radius = Math.min(width, height) * 0.405;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      const projected = points.map((p) => {
        const x = p.x * cos - p.z * sin;
        const z = p.x * sin + p.z * cos;
        const perspective = 3.1 / (3.1 - z * 0.48);
        return { x: width / 2 + x * radius * perspective, y: height / 2 + p.y * radius * perspective, z, size: p.size * perspective };
      }).sort((a, b) => a.z - b.z);
      const glow = ctx.createRadialGradient(width/2,height/2,0,width/2,height/2,radius*1.2);
      glow.addColorStop(0,"rgba(150,55,210,.16)"); glow.addColorStop(.65,"rgba(100,30,150,.08)"); glow.addColorStop(1,"rgba(20,5,35,0)");
      ctx.fillStyle=glow;ctx.beginPath();ctx.arc(width/2,height/2,radius*1.2,0,Math.PI*2);ctx.fill();
      projected.forEach((p) => {
        const alpha = 0.3 + ((p.z + 1) / 2) * 0.68;
        ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
        ctx.fillStyle = "rgba(221,170,255," + alpha.toFixed(2) + ")";
        ctx.shadowBlur = p.z > 0.25 ? 7 : 2;
        ctx.shadowColor = "#b84cff";
        ctx.fill();
      });
      ctx.shadowBlur = 0;
      ctx.strokeStyle="rgba(202,135,255,.42)";ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(width/2,height/2,radius*1.035,0,Math.PI*2);ctx.stroke();
      if (visible && !reduceMotion.matches) { angle += 0.0028; raf = window.requestAnimationFrame(draw); }
    };
    const restart = () => { window.cancelAnimationFrame(raf); draw(); };
    const onVisibility = () => { visible = !document.hidden; restart(); };
    const observer = new ResizeObserver(() => { resize(); restart(); });
    resize(); observer.observe(host); restart();
    document.addEventListener("visibilitychange",onVisibility);
    reduceMotion.addEventListener("change",restart);
    return () => { window.cancelAnimationFrame(raf);observer.disconnect();document.removeEventListener("visibilitychange",onVisibility);reduceMotion.removeEventListener("change",restart); };
  }, []);
  useEffect(() => {
    const drawChart = (canvas: HTMLCanvasElement | null, mode: number) => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width, h = rect.height;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(180,150,220,.14)";
      for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(0, h * i / 5); ctx.lineTo(w, h * i / 5); ctx.stroke(); }
      ctx.beginPath();
      for (let i = 0; i < 100; i++) {
        const x = i / 99 * w;
        const value = 0.5 + Math.sin(i * 0.11 + mode) * 0.15 + Math.cos(i * 0.037 + mode) * 0.1 + Math.sin(i * 0.29) * 0.035;
        const y = h * (1 - value);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = mode === 1 ? "mediumorchid" : "violet";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    };
    const render = () => chartRefs.current.forEach((canvas, index) => drawChart(canvas, index));
    render();
    const id = window.setInterval(render, 4200);
    window.addEventListener("resize", render);
    return () => { window.clearInterval(id); window.removeEventListener("resize", render); };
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
        const value = 0.5 + Math.sin(i * 0.11 + mode) * 0.15 + Math.cos(i * 0.037 + mode) * 0.1 + Math.sin(i * 0.29) * 0.035;
        const y = h * (1 - value);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = mode === 1 ? "#c56cff" : "#d99aff";
      ctx.lineWidth = 1.4;
      ctx.stroke();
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
    let active = true;
    const load = async () => {
      setFeedState("CONNECTING · BINANCE");
      try {
        const symbols = encodeURIComponent(JSON.stringify(["BTCUSDT","ETHUSDT","BNBUSDT","SOLUSDT","XRPUSDT"]));
        const response = await fetch(`https://api.binance.com/api/v3/ticker/24hr?symbols=${symbols}`, { cache: "no-store" });
        if (!response.ok) throw new Error(`Exchange returned ${response.status}`);
        const rows = await response.json() as Array<{symbol:string;lastPrice:string;priceChangePercent:string}>;
        if (!active || !Array.isArray(rows)) return;
        setAssets((current) => current.map((asset) => {
          const row = rows.find((item) => item.symbol === asset.symbol);
          return row ? { ...asset, price: Number(row.lastPrice), change: Number(row.priceChangePercent) } : asset;
        }));
        setFeedState("LIVE · BINANCE SPOT");
        setLastUpdated("LIVE DATA · " + new Date().toLocaleTimeString());
      } catch {
        if (active) { setFeedState("LIVE FEED · OFFLINE"); setLastUpdated("CONNECTION FAILED · CHECK NETWORK"); }
      }
    };
    void load();
    const id = window.setInterval(load, 30000);
    return () => { active = false; window.clearInterval(id); };
  }, [feed]);
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = heroRef.current;
    if (!canvas || !host) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, raf = 0, visible = !document.hidden;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      canvas.style.width = rect.width + "px";
      canvas.style.height = rect.height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = () => {
      if (!visible || reduceMotion.matches) return;
      const w = host.clientWidth, h = host.clientHeight;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < 48; i++) {
        const x = (i * 137.5 + frame * (i % 3 + 0.12)) % Math.max(1, w);
        const y = (i * 71.7 + Math.sin(frame * 0.012 + i) * 22) % Math.max(1, h);
        ctx.beginPath();
        ctx.arc(x, y, i % 7 === 0 ? 1.5 : 0.7, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(205,145,255," + (0.13 + (i % 5) * 0.065) + ")";
        ctx.fill();
      }
      frame++;
      raf = window.requestAnimationFrame(draw);
    };
    const restart = () => {
      window.cancelAnimationFrame(raf);
      if (visible && !reduceMotion.matches) raf = window.requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, host.clientWidth, host.clientHeight);
    };
    const onVisibility = () => { visible = !document.hidden; restart(); };
    resize(); restart();
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("resize", resize);
    reduceMotion.addEventListener("change", restart);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("resize", resize);
      reduceMotion.removeEventListener("change", restart);
    };
  }, []);
  useEffect(() => {
    const drawChart = (canvas: HTMLCanvasElement | null, mode: number) => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width, h = rect.height;
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(180,150,220,.14)";
      for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(0, h * i / 5); ctx.lineTo(w, h * i / 5); ctx.stroke(); }
      ctx.beginPath();
      for (let i = 0; i < 100; i++) {
        const x = i / 99 * w;
        const value = 0.5 + Math.sin(i * 0.11 + mode) * 0.15 + Math.cos(i * 0.037 + mode) * 0.1 + Math.sin(i * 0.29) * 0.035;
        const y = h * (1 - value);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = mode === 1 ? "mediumorchid" : "violet";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    };
    const render = () => chartRefs.current.forEach((canvas, index) => drawChart(canvas, index));
    render();
    const id = window.setInterval(render, 4200);
    window.addEventListener("resize", render);
    return () => { window.clearInterval(id); window.removeEventListener("resize", render); };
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
        <div className="nx-heading"><div><span>MARKET COVERAGE</span><h2>Asset surveillance</h2></div><div className="nx-feed-controls"><button className={feed === "demo" ? "selected" : ""} onClick={() => { setFeed("demo"); setFeedState("DEMO DATA · LOCAL"); setLastUpdated("DEMO VALUES · NOT LIVE"); }}>DEMO FEED</button><button className={feed === "live" ? "selected" : ""} onClick={() => setFeed("live")}>BINANCE LIVE</button></div></div>
        <div className="nx-market-tools"><label className="nx-search"><span>⌕</span><input id="nx-market-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search instruments or symbols…" aria-label="Search market instruments"/><kbd>/</kbd></label><div className="nx-filter-tabs" aria-label="Filter instruments">{(["ALL", "WATCHLIST", "CRYPTO", "TRADITIONAL"] as const).map((filter) => <button key={filter} className={marketFilter === filter ? "selected" : ""} onClick={() => setMarketFilter(filter)}>{filter}{filter === "WATCHLIST" ? ` · ${watchlist.length}` : ""}</button>)}</div><small className="nx-update-label">{lastUpdated}</small></div>
        <div className="nx-assets">{visibleAssets.map((asset) => <article className="nx-asset nx-asset-interactive" key={asset.symbol} role="button" tabIndex={0} aria-label={`Open ${asset.name} chart`} onClick={() => setSelectedAsset(asset)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedAsset(asset); } }}><button className={`nx-watch-toggle ${watchlist.includes(asset.symbol) ? "active" : ""}`} aria-label={`${watchlist.includes(asset.symbol) ? "Remove from" : "Add to"} watchlist`} title="Toggle watchlist" onClick={(event) => { event.stopPropagation(); setWatchlist((current) => current.includes(asset.symbol) ? current.filter((symbol) => symbol !== asset.symbol) : [...current, asset.symbol]); }}>★</button><div className="nx-asset-top"><span>{asset.symbol}</span><small>{asset.name}</small></div><strong>{asset.prefix ?? ""}{format(asset.price)}</strong><div className={asset.change < 0 ? "nx-change is-down" : "nx-change is-up"}>{asset.change > 0 ? "+" : ""}{asset.change.toFixed(2)}% <span>{asset.change >= 0 ? "▲" : "▼"}</span><small>{asset.live && feed === "live" ? "LIVE" : "REFERENCE"}</small></div><Sparkline seed={asset.symbol.length + asset.price % 9}/></article>)}</div>
        {visibleAssets.length === 0 && <div className="nx-empty">NO MATCHING INSTRUMENTS / CLEAR SEARCH OR CHANGE FILTER</div>}
        <p className="nx-disclosure">Live mode requests public Binance spot ticker data for BTC, ETH, BNB, SOL and XRP. NVIDIA, NASDAQ 100 and Gold remain clearly marked reference values. Demo mode uses sample values. No account connection or trading is performed.</p>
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
