import { useEffect, useMemo, useRef, useState } from "react";

type Asset = { symbol: string; name: string; price: number; change?: number; live: boolean; prefix?: string; direction?: "up" | "down"; history?: number[] };
const initialAssets: Asset[] = [
  { symbol: "BTCUSDT", name: "BITCOIN", price: 0, live: false, prefix: "$" },
  { symbol: "ETHUSDT", name: "ETHEREUM", price: 0, live: false, prefix: "$" },
  { symbol: "BNBUSDT", name: "BNB", price: 0, live: false, prefix: "$" },
  { symbol: "SOLUSDT", name: "SOLANA", price: 0, live: false, prefix: "$" },
  { symbol: "XRPUSDT", name: "XRP", price: 0, live: false, prefix: "$" },
];
const format = (value: number) => value.toLocaleString("en-US", { maximumFractionDigits: value >= 1000 ? 2 : 4, minimumFractionDigits: 2 });


function MiniLine({ values }: { values?: number[] }) {
  if (!values || values.length < 2) return <div className="nx-mini-wait">COLLECTING PRICE HISTORY</div>;
  const width = 220, height = 38, min = Math.min(...values), max = Math.max(...values);
  const range = Math.max(max - min, Math.abs(max) * 0.00001, 0.000001);
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * width;
    const y = height - 3 - ((value - min) / range) * (height - 6);
    return x.toFixed(1) + "," + y.toFixed(1);
  }).join(" ");
  const rising = values[values.length - 1] >= values[0];
  return <svg className={"nx-mini-line " + (rising ? "is-up" : "is-down")} viewBox="0 0 220 38" preserveAspectRatio="none" aria-label="Recent live price line"><polyline points={points}/></svg>;
}

function NexusHome() {
  const [assets, setAssets] = useState(initialAssets);
  const [feed] = useState<"live">("live");
  const [feedState, setFeedState] = useState("CONNECTING TO EXCHANGES");
  const [clock, setClock] = useState("UTC --:--:--");
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [search, setSearch] = useState("");
  const [marketFilter, setMarketFilter] = useState<"ALL" | "WATCHLIST" | "CRYPTO" | "TRADITIONAL">("ALL");
  const [watchlist, setWatchlist] = useState<string[]>(["BTCUSDT", "ETHUSDT", "NVDA", "XAUUSD"]);
  const [lastUpdated, setLastUpdated] = useState("WAITING FOR FIRST MARKET TICK");
  const heroRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shellRef = useRef<HTMLElement>(null);
  const powerCanvasRef = useRef<HTMLCanvasElement>(null);
  const coreCanvasRef = useRef<HTMLCanvasElement>(null);
  // Lightweight animated 3D particle globe inside the central reactor.
  useEffect(() => {
    const canvas = coreCanvasRef.current, host = heroRef.current;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !host || !ctx) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0, last = 0, visible = !document.hidden, width = 1, height = 1;
    const nodeCount = window.innerWidth < 700 ? 84 : 124;
    const nodes = Array.from({ length: nodeCount }, (_, i) => {
      const y = 1 - 2 * i / (nodeCount - 1), radius = Math.sqrt(Math.max(0, 1 - y * y));
      const angle = Math.PI * (3 - Math.sqrt(5)) * i;
      return { x: Math.cos(angle) * radius, y, z: Math.sin(angle) * radius };
    });
    const resize = () => {
      const rect = canvas.getBoundingClientRect(); width = Math.max(1, rect.width); height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (now = 0) => {
      if (now - last < 33 && visible && !motion.matches) { raf = requestAnimationFrame(draw); return; }
      last = now; ctx.clearRect(0, 0, width, height);
      const radius = Math.min(width, height) * .38, angle = motion.matches ? .5 : now * .00016;
      const ca = Math.cos(angle), sa = Math.sin(angle), ct = Math.cos(-.22), st = Math.sin(-.22);
      const points = nodes.map(p => {
        const x = p.x * ca - p.z * sa, z0 = p.x * sa + p.z * ca;
        const y = p.y * ct - z0 * st, z = p.y * st + z0 * ct, k = 2.5 / (2.5 - z * .45);
        return { x: width / 2 + x * radius * k, y: height / 2 + y * radius * k, depth: (z + 1) / 2 };
      });
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
        const a = points[i], b = points[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 < radius * radius * .105) {
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = "rgba(190,116,255," + ((1 - d2 / (radius * radius * .105)) * (.10 + (a.depth + b.depth) * .11)) + ")";
          ctx.lineWidth = .7; ctx.stroke();
        }
      }
      points.forEach((p, i) => {
        ctx.beginPath(); ctx.arc(p.x, p.y, (i % 9 === 0 ? 1.8 : .8) + p.depth * .7, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(225,184,255," + (.25 + p.depth * .7) + ")";
        ctx.shadowBlur = p.depth * 8; ctx.shadowColor = "rgba(190,116,255,.8)"; ctx.fill();
      });
      ctx.restore();
      if (visible && !motion.matches) raf = requestAnimationFrame(draw);
    };
    const restart = () => { cancelAnimationFrame(raf); if (visible) raf = requestAnimationFrame(draw); };
    const observer = new ResizeObserver(() => { resize(); restart(); });
    resize(); observer.observe(canvas); restart();
    const onVisibility = () => { visible = !document.hidden; restart(); };
    document.addEventListener("visibilitychange", onVisibility); motion.addEventListener("change", restart);
    window.addEventListener("resize", resize);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); document.removeEventListener("visibilitychange", onVisibility); motion.removeEventListener("change", restart); window.removeEventListener("resize", resize); };
  }, []);

  useEffect(() => {
    const update = () => setClock("UTC " + new Date().toISOString().slice(11, 19));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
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
        const direction = asset.live ? (consensus > asset.price ? "up" : consensus < asset.price ? "down" : asset.direction) : asset.direction;
        const history = [...(asset.history ?? []), consensus].slice(-60);
        return { ...asset, price: consensus, direction, history, ...(change === undefined ? {} : { change }), live: true };
      }));
      latestTick.set(source, Date.now());
      setLastUpdated("LATEST TICK · " + new Date().toLocaleTimeString());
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
          setFeedState("LIVE SOCKETS · " + opened.size + "/11");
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
            setFeedState("RECONNECTING · " + opened.size + "/11 SOCKETS");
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
    Promise.all(symbols.map(async symbol => {
      try {
        const response = await fetch("https://api.binance.com/api/v3/klines?symbol=" + symbol + "&interval=1m&limit=48", { cache: "no-store" });
        if (!response.ok) return null;
        const rows = await response.json() as Array<[number, string, string, string, string]>;
        return { symbol, values: rows.map(row => Number(row[4])).filter(value => Number.isFinite(value) && value > 0) };
      } catch { return null; }
    })).then(results => {
      if (!active) return;
      setAssets(current => current.map(asset => {
        const seed = results.find(result => result?.symbol === asset.symbol);
        return seed?.values.length ? { ...asset, history: [...seed.values, ...(asset.history ?? [])].slice(-60) } : asset;
      }));
    });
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
  }, []);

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
      for (let i = 0; i < 30; i++) {
        const side = i % 2;
        const band = w * .17;
        const x = side === 0
          ? (i * 31.7 + frame * (i % 3 + .08)) % Math.max(1, band)
          : w - ((i * 31.7 + frame * (i % 3 + .08)) % Math.max(1, band));
        const y = (i * 71.7 + Math.sin(frame * .009 + i) * 18) % Math.max(1, h);
        ctx.beginPath(); ctx.arc(x, y, i % 8 === 0 ? 1.25 : .6, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(205,145,255," + (.12 + (i % 5) * .055) + ")"; ctx.fill();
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

  // Continuous reactor-to-instrument energy streams. Coordinates are measured in the
  // document shell so the effect remains attached to cards while scrolling.
  useEffect(() => {
    const canvas = powerCanvasRef.current;
    const root = shellRef.current;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !root || !ctx) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let visible = !document.hidden;
    let width = 0;
    let height = 0;
    let lastFrame = 0;
    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      canvas.style.width = "100vw";
      canvas.style.height = "100vh";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = (now = 0) => {
      if (now - lastFrame < 50 && visible && !reducedMotion.matches) {
        raf = window.requestAnimationFrame(draw);
        return;
      }
      lastFrame = now;
      ctx.clearRect(0, 0, width, height);
      const cards = Array.from(root.querySelectorAll<HTMLElement>(".nx-asset"));
      const hero = root.querySelector(".nx-hero");
      const heroRect = hero?.getBoundingClientRect();
      const sy = heroRect ? Math.max(80, Math.min(height - 80, heroRect.top + heroRect.height * .5)) : height * .5;
      if (cards.length) {
        const time = now * 0.001;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        cards.forEach((card, cardIndex) => {
          const rect = card.getBoundingClientRect();
          if (rect.bottom < -80 || rect.top > height + 80) return;
          const ex = rect.left + rect.width / 2;
          const ey = rect.top + rect.height / 2;
          const sx = ex < width / 2 ? 12 : width - 12;
          const dx = ex - sx;
          const dy = ey - sy;
          const bend = Math.min(150, Math.abs(dx) * .16 + Math.abs(dy) * .08);
          const cx = sx + dx * .52 + (cardIndex % 2 ? -bend : bend);
          const cy = sy + dy * .48 - bend * .42;
          const accent = "198,126,255";
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(cx, cy, ex, ey);
          ctx.strokeStyle = "rgba(177,91,255,.12)";
          ctx.lineWidth = 1;
          ctx.stroke();
          for (let p = 0; p < 7; p++) {
            const phase = (time * (.105 + (p % 3) * .012) + p / 7 + cardIndex * .137) % 1;
            const reverse = p % 3 === 0;
            const t = reverse ? 1 - phase : phase;
            const one = 1 - t;
            const x = one * one * sx + 2 * one * t * cx + t * t * ex;
            const y = one * one * sy + 2 * one * t * cy + t * t * ey;
            const tailT = Math.max(0, t + (reverse ? .035 : -.035));
            const tailOne = 1 - tailT;
            const tx = tailOne * tailOne * sx + 2 * tailOne * tailT * cx + tailT * tailT * ex;
            const ty = tailOne * tailOne * sy + 2 * tailOne * tailT * cy + tailT * tailT * ey;
            const alpha = .28 + Math.sin(phase * Math.PI) * .62;
            ctx.beginPath();
            ctx.moveTo(tx, ty);
            ctx.lineTo(x, y);
            ctx.strokeStyle = "rgba(" + accent + "," + (alpha * .72) + ")";
            ctx.lineWidth = p % 3 === 0 ? 1 : 1.45;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(x, y, p % 3 === 0 ? 1.15 : 1.8, 0, Math.PI * 2);
            ctx.fillStyle = "rgba(" + accent + "," + alpha + ")";
            ctx.fill();
          }
          const pulse = .5 + .5 * Math.sin(time * 2.4 + cardIndex * 1.7);
          ctx.beginPath();
          ctx.arc(ex, ey, 3 + pulse * 3, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(" + accent + "," + (.22 + pulse * .3) + ")";
          ctx.lineWidth = 1;
          ctx.stroke();
        });
        ctx.restore();
      }
      if (visible && !reducedMotion.matches) raf = window.requestAnimationFrame(draw);
    };
    const restart = () => {
      window.cancelAnimationFrame(raf);
      if (visible) draw();
      else ctx.clearRect(0, 0, width, height);
    };
    const observer = new ResizeObserver(() => { resize(); restart(); });
    resize();
    observer.observe(root);
    const onVisibility = () => { visible = !document.hidden; restart(); };
    document.addEventListener("visibilitychange", onVisibility);
    reducedMotion.addEventListener("change", restart);
    window.addEventListener("resize", resize);
    restart();
    return () => {
      window.cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reducedMotion.removeEventListener("change", restart);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const ticker = useMemo(() => [...assets.filter(asset => asset.live), ...assets.filter(asset => asset.live)], [assets]);
  const visibleAssets = useMemo(() => assets.filter((asset) => {
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || asset.symbol.toLowerCase().includes(term) || asset.name.toLowerCase().includes(term);
    const crypto = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT"].includes(asset.symbol);
    const matchesFilter = marketFilter === "ALL" || (marketFilter === "WATCHLIST" ? watchlist.includes(asset.symbol) : marketFilter === "CRYPTO" ? crypto : false);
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
    <main className="nx-shell" ref={shellRef}>
      <header className="nx-topbar">
        <a className="nx-brand" href="#top" aria-label="NEXUS home"><span className="nx-mark">N</span><span><b>NEXUS</b><small>GLOBAL MARKET INTELLIGENCE</small></span></a>
        <nav className="nx-nav"><a href="#markets">Markets</a><a href="#network">Exchange network</a></nav>
        <div className="nx-top-status"><span className="nx-live-dot" />{feedState}<time>{clock}</time></div>
      </header>
      <div className="nx-ticker" aria-label="Live market ticker"><div className="nx-ticker-track">{ticker.length ? ticker.map((asset, i) => <span key={`${asset.symbol}-${i}`}><b>{asset.symbol}</b> {format(asset.price)} {asset.change === undefined ? "" : <i className={asset.change < 0 ? "is-down" : "is-up"}>{asset.change > 0 ? "+" : ""}{asset.change.toFixed(2)}%</i>}</span>) : <span>AWAITING LIVE MARKET DATA</span>}</div></div>
      <section className="nx-hero" id="top" ref={heroRef}>
        
        <div className="nx-hero-shade" />
        <canvas ref={canvasRef} className="nx-particles" aria-hidden="true" />
        <div className="nx-cross nx-cross-h" /><div className="nx-cross nx-cross-v" />
        <div className="nx-hero-meta nx-meta-left">DATA ROUTING<br/><b>PUBLIC WEBSOCKETS</b><br/>MODE <b>READ ONLY</b></div>
        <div className="nx-hero-meta nx-meta-right">EXCHANGE NETWORK<br/><b>11 ENDPOINTS</b><br/>STATUS <b>LIVE MONITOR</b></div>
        <div className="nx-reactor" aria-label="Animated circular market core"><canvas ref={coreCanvasRef} className="nx-core-network" aria-hidden="true"/><div className="nx-orbit nx-orbit-a"/><div className="nx-orbit nx-orbit-b"/><div className="nx-orbit nx-orbit-c"/><div className="nx-orbit nx-orbit-d"/><div className="nx-reactor-center"><span>GLOBAL INDEX</span><strong>∞</strong><span>MARKET CORE</span><small>SYNC <b>NETWORK</b></small></div></div>
        <div className="nx-hero-meta nx-meta-bottom-left">MARKET STREAM / <b>EVENT DRIVEN</b><br/>SOURCE <b>PUBLIC DATA</b></div>
        <div className="nx-hero-meta nx-meta-bottom-right">DATA INTEGRITY<br/><b>FRESH QUOTES</b><br/>EXECUTION <b>DISABLED</b></div>
        <div className="nx-hero-title"><span>THE MARKET, IN MOTION.</span><h1>See the signal<br/>inside the noise.</h1><p>A monochrome command view of global markets, momentum and flow.</p></div>
      </section>
      <section className="nx-metrics" aria-label="Live market coverage"><Metric label="EXCHANGE SOCKETS" value={feedState.includes("/11") ? feedState.split("·").pop()?.trim() ?? "0 / 11" : "0 / 11"} foot="CONNECTION STATUS"/><Metric label="LIVE INSTRUMENTS" value={`${assets.filter(a => a.live).length} / ${assets.length}`} foot="RECEIVING MARKET TICKS"/><Metric label="LAST MARKET UPDATE" value={lastUpdated.startsWith("LATEST TICK") ? lastUpdated.replace("LATEST TICK · ", "") : "WAITING"} foot="EXCHANGE TIMESTAMP"/><Metric label="DATA MODE" value="LIVE ONLY" foot="NO SYNTHETIC QUOTES"/></section>
      <section id="markets" className="nx-section">
        <div className="nx-heading"><div><span>MARKET COVERAGE</span><h2>Live asset surveillance</h2></div><small>PUBLIC EXCHANGE DATA · READ ONLY</small></div>
        <div className="nx-market-tools"><label className="nx-search"><span>⌕</span><input id="nx-market-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search instruments or symbols…" aria-label="Search market instruments"/><kbd>/</kbd></label><div className="nx-filter-tabs" aria-label="Filter instruments">{(["ALL", "WATCHLIST", "CRYPTO"] as const).map((filter) => <button key={filter} className={marketFilter === filter ? "selected" : ""} onClick={() => setMarketFilter(filter)}>{filter}{filter === "WATCHLIST" ? ` · ${watchlist.length}` : ""}</button>)}</div><small className="nx-update-label">{lastUpdated}</small></div>
        <div className="nx-assets">{visibleAssets.map((asset) => <article className="nx-asset nx-asset-interactive" data-direction={asset.direction ?? "neutral"} key={asset.symbol} role="button" tabIndex={0} aria-label={`Open ${asset.name} chart`} onClick={() => setSelectedAsset(asset)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelectedAsset(asset); } }}><button className={`nx-watch-toggle ${watchlist.includes(asset.symbol) ? "active" : ""}`} aria-label={`${watchlist.includes(asset.symbol) ? "Remove from" : "Add to"} watchlist`} title="Toggle watchlist" onClick={(event) => { event.stopPropagation(); setWatchlist((current) => current.includes(asset.symbol) ? current.filter((symbol) => symbol !== asset.symbol) : [...current, asset.symbol]); }}>★</button><div className="nx-asset-top"><span>{asset.symbol}</span><small>{asset.name}</small></div><div className="nx-asset-spark"><MiniLine values={asset.history}/><small>1M PRICE TRACE</small></div>{asset.live ? <><strong key={asset.price} className={"nx-price-tick " + (asset.direction === "up" ? "tick-up" : asset.direction === "down" ? "tick-down" : "")}>{asset.prefix ?? ""}{format(asset.price)}</strong><div className={asset.change === undefined ? "nx-change" : asset.change < 0 ? "nx-change is-down" : "nx-change is-up"}>{asset.change === undefined ? "24H CHANGE —" : `${asset.change > 0 ? "+" : ""}${asset.change.toFixed(2)}%`} {asset.change === undefined ? "" : <span>{asset.change >= 0 ? "▲" : "▼"}</span>}<small>LIVE · STREAM</small></div></> : <div className="nx-awaiting">WAITING FOR LIVE QUOTE<small>QUOTE NOT YET RECEIVED</small></div>}</article>)}</div>
        {visibleAssets.length === 0 && <div className="nx-empty">NO MATCHING INSTRUMENTS / CLEAR SEARCH OR CHANGE FILTER</div>}
        <p className="nx-disclosure">Prices and percentage changes appear only after a valid exchange tick is received. Coverage varies by provider. Unverified prices, simulated charts and trading signals are not displayed.</p>
      </section>
      <section id="network" className="nx-section">
        <div className="nx-heading"><div><span>DATA INFRASTRUCTURE</span><h2>Exchange network</h2></div><small>11 PUBLIC ENDPOINTS CONFIGURED</small></div>
        <div className="nx-network-list">{["BINANCE","COINBASE","KRAKEN","OKX","BYBIT","GATE.IO","BITGET","MEXC","BITFINEX","KUCOIN","WHITEBIT"].map(name => <div className="nx-network-item" key={name}><span className="nx-network-dot"/><b>{name}</b><small>PUBLIC WEBSOCKET</small></div>)}</div>
        <p className="nx-disclosure">A configured endpoint is not necessarily connected or currently supplying data. The connection counter reports open WebSocket sessions; live instrument status appears only after valid quotes arrive. No account connection or trading is performed.</p>
      </section>
      {selectedAsset && <InstrumentDetail asset={selectedAsset} feed={feed} onClose={() => setSelectedAsset(null)}/>}
      <section id="orderflow" className="nx-section nx-orderflow-section">
        <div className="nx-heading"><div><span>MARKET MICROSTRUCTURE</span><h2>Live order flow</h2></div><small>BTC / USDT · BINANCE SPOT DEPTH</small></div>
        <OrderFlow />
      </section>
      <footer className="nx-footer"><span>NEXUS / MARKET INTELLIGENCE</span><span>NO EXECUTION · NO TRADING · NO FINANCIAL SIGNALS</span><span>LOCAL TIME IN UTC</span></footer>
    </main>
  );
}

function InstrumentDetail({ asset, feed, onClose }: { asset: Asset; feed: "live"; onClose: () => void }) {
  const [timeframe, setTimeframe] = useState("5m");
  const [candles, setCandles] = useState<Array<{ open: number; high: number; low: number; close: number; time: number }>>([]);
  const [status, setStatus] = useState("CONNECTING TO LIVE CANDLES");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const crypto = ["BTCUSDT", "ETHUSDT", "BNBUSDT", "SOLUSDT", "XRPUSDT"].includes(asset.symbol);
  useEffect(() => {
    let active = true;
    let socket: WebSocket | null = null;
    const intervals: Record<string, string> = { "1m": "1m", "5m": "5m", "15m": "15m", "1h": "1h", "4h": "4h", "1d": "1d", "1w": "1w" };
    const load = async () => {
      if (crypto) {
        try {
          const response = await fetch(`https://api.binance.com/api/v3/klines?symbol=${asset.symbol}&interval=${intervals[timeframe]}&limit=72`, { cache: "no-store" });
          if (!response.ok) throw new Error("Market endpoint unavailable");
          const rows = await response.json() as Array<[number, string, string, string, string]>;
          if (!active) return;
          setCandles(rows.map((row) => ({ time: row[0], open: Number(row[1]), high: Number(row[2]), low: Number(row[3]), close: Number(row[4]) })));
          setStatus("BINANCE SPOT · " + timeframe.toUpperCase() + " LIVE");
          socket = new WebSocket("wss://stream.binance.com:9443/ws/" + asset.symbol.toLowerCase() + "@kline_" + intervals[timeframe]);
          socket.onmessage = event => {
            if (!active) return;
            try {
              const packet = JSON.parse(String(event.data));
              const k = packet?.k;
              if (!k) return;
              const next = { time: Number(k.t), open: Number(k.o), high: Number(k.h), low: Number(k.l), close: Number(k.c) };
              if (![next.open,next.high,next.low,next.close].every(Number.isFinite)) return;
              setCandles(current => {
                const index = current.findIndex(candle => candle.time === next.time);
                if (index >= 0) return current.map((candle, i) => i === index ? next : candle);
                return [...current, next].slice(-72);
              });
            } catch { /* Ignore malformed candle packets. */ }
          };
          socket.onopen = () => { if (active) setStatus("LIVE SOCKET · " + timeframe.toUpperCase() + " CANDLES"); };
          socket.onerror = () => { if (active) setStatus("LIVE RESTORE PENDING · " + timeframe.toUpperCase()); };
          return;
        } catch { if (active) { setStatus("LIVE CANDLES UNAVAILABLE"); setCandles([]); } }
      } else if (active) { setStatus("LIVE CANDLES UNAVAILABLE"); setCandles([]); }
    };
    void load();
    return () => { active = false; socket?.close(); };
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
        ctx.strokeStyle = up ? "#4ade80" : "#fb7185"; ctx.fillStyle = up ? "#4ade80" : "#fb7185";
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
      <div className="nx-detail-quote"><div><span>LAST PRICE</span><strong>{last ? `${asset.prefix ?? ""}${format(last.close)}` : "—"}</strong></div><div><span>24H CHANGE</span><strong className={asset.change === undefined ? "" : asset.change < 0 ? "is-down" : "is-up"}>{asset.change === undefined ? "—" : `${asset.change > 0 ? "+" : ""}${asset.change.toFixed(2)}%`}</strong></div><div><span>SESSION HIGH</span><strong>{last ? format(last.high) : "—"}</strong></div><div><span>SESSION LOW</span><strong>{last ? format(last.low) : "—"}</strong></div></div>
      <div className="nx-detail-toolbar"><span>{status}</span><div>{["1m", "5m", "15m", "1h", "4h", "1d", "1w"].map((t) => <button key={t} className={timeframe === t ? "selected" : ""} onClick={() => setTimeframe(t)}>{t}</button>)}</div></div>
      <div className="nx-detail-chart">{candles.length ? <canvas key={timeframe} ref={canvasRef}/> : <div className="nx-chart-empty">LIVE CANDLE DATA UNAVAILABLE</div>}</div>
      <div className="nx-detail-foot"><span>OHLC · LIVE CANDLESTREAM</span><span>{crypto ? "PUBLIC EXCHANGE DATA" : "LIVE DATA UNAVAILABLE"}</span></div>
      <p className="nx-detail-note">Candles are loaded from a public exchange endpoint. No orders can be placed from this interface.</p>
    </section>
  </div>;
}

type DepthLevel = { price: number; quantity: number };
function OrderFlow() {
  const [bids, setBids] = useState<DepthLevel[]>([]);
  const [asks, setAsks] = useState<DepthLevel[]>([]);
  const [status, setStatus] = useState("CONNECTING TO LIVE DEPTH");
  const [updated, setUpdated] = useState("—");
  useEffect(() => {
    let active = true;
    let busy = false;
    const load = async () => {
      if (busy) return;
      busy = true;
      try {
        const response = await fetch("https://api.binance.com/api/v3/depth?symbol=BTCUSDT&limit=10", { cache: "no-store" });
        if (!response.ok) throw new Error("Depth endpoint unavailable");
        const data = await response.json() as { bids: string[][]; asks: string[][] };
        if (!active) return;
        const nextBids = data.bids.slice(0, 8).map(([price, quantity]) => ({ price: Number(price), quantity: Number(quantity) }));
        const nextAsks = data.asks.slice(0, 8).map(([price, quantity]) => ({ price: Number(price), quantity: Number(quantity) }));
        setBids(nextBids); setAsks(nextAsks);
        setStatus("LIVE REST DEPTH · 5S REFRESH");
        setUpdated(new Date().toLocaleTimeString());
      } catch {
        if (active) setStatus("DEPTH FEED TEMPORARILY UNAVAILABLE");
      } finally { busy = false; }
    };
    void load();
    const timer = window.setInterval(() => { void load(); }, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  const max = Math.max(1, ...bids.map(x => x.quantity), ...asks.map(x => x.quantity));
  const bestBid = bids[0]?.price, bestAsk = asks[0]?.price;
  const spread = bestBid && bestAsk ? bestAsk - bestBid : null;
  const side = (items: DepthLevel[], kind: "bid" | "ask") => <div className="nx-depth-side">
    <div className="nx-depth-label"><span>{kind === "bid" ? "BIDS" : "ASKS"}</span><span>PRICE / BTC SIZE</span></div>
    {items.map((item, index) => <div className={"nx-depth-row " + kind} key={kind + index}>
      <i style={{ width: Math.max(2, item.quantity / max * 100) + "%" }} />
      <span>{item.price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
      <b>{item.quantity.toFixed(4)}</b>
    </div>)}
    {!items.length && <div className="nx-depth-empty">WAITING FOR DEPTH SNAPSHOT</div>}
  </div>;
  return <div className="nx-orderflow">
    <div className="nx-orderflow-top"><span><i className="nx-live-dot" /> {status}</span><small>UPDATED {updated}</small></div>
    <div className="nx-depth-summary"><div><small>BEST BID</small><strong className="bid-text">{bestBid ? bestBid.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"}</strong></div><div><small>SPREAD</small><strong>{spread === null ? "—" : spread.toFixed(2)}</strong></div><div><small>BEST ASK</small><strong className="ask-text">{bestAsk ? bestAsk.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "—"}</strong></div></div>
    <div className="nx-depth-book">{side(bids, "bid")}{side(asks, "ask")}</div>
    <p className="nx-disclosure">Public BTC/USDT order-book depth snapshot. Refreshes every five seconds; this is displayed market depth, not executed trade flow.</p>
  </div>;
}

function Metric({ label, value, foot }: { label: string; value: string; foot: string }) { return <div className="nx-metric"><span>{label}</span><strong>{value}</strong><small>{foot}</small></div>; }


export default function NexusApp() { return <NexusHome />; }
