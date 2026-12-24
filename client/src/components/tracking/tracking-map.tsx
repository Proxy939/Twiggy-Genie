"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { CarIcon, HomeIcon, StoreIcon } from "@/components/ui/icons";
import { statusLabel } from "@/lib/utils/format";
import { pick, pointAlong, progress, type Coord } from "@/lib/utils/tracking";
import type { Order } from "@/types/api";

type Route = { restaurant_id: string; restaurant_name: string; coordinates: Coord[]; distance_m: number; duration_s: number };

const STYLE = "https://tiles.openfreemap.org/styles/positron";
const INK = "#2b2a27";

/** Map marker element with a React icon inside. */
function markerEl(kind: "store" | "home" | "car", roots: Root[]) {
  const el = document.createElement("div");
  el.className =
    kind === "car"
      ? "flex size-10 items-center justify-center rounded-full border-2 border-ink-900 bg-white text-ink-900 shadow-btn"
      : "flex size-9 items-center justify-center rounded-full border-2 border-white bg-ink-900 text-white shadow-btn";
  if (kind === "car") el.dataset.testid = "car-marker";
  const root = createRoot(el);
  const Icon = kind === "car" ? CarIcon : kind === "store" ? StoreIcon : HomeIcon;
  root.render(<Icon width={kind === "car" ? 22 : 18} height={kind === "car" ? 22 : 18} />);
  roots.push(root);
  return el;
}

/**
 * Demo delivery map: a pre-made road route for the order's city (picked by order id), the restaurant and
 * home at its two ends, and a car placed by the order status and timeline times, not by a live location.
 */
export function TrackingMap({ order, chat = false, className = "" }: { order: Order; chat?: boolean; className?: string }) {
  const figure = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const latest = useRef(order);
  const restart = useRef(() => {});
  useEffect(() => {
    latest.current = order;
    restart.current(); // a status change can start or stop the car
  }, [order]);
  const city = order.delivery_address.city;
  const id = order.id;

  useEffect(() => {
    const fig = figure.current!;
    fig.dataset.animating = "false";
    let stopped = false;
    let map: import("maplibre-gl").Map | undefined;
    let car: import("maplibre-gl").Marker | undefined;
    let frame = 0;
    let timer: ReturnType<typeof setInterval> | undefined;
    const roots: Root[] = [];
    let coords: Coord[] = [];
    let lastWrite = 0;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Only OUT_FOR_DELIVERY moves the car; every other status is a fixed point.
    const moving = () => latest.current.status === "OUT_FOR_DELIVERY";

    const tick = () => {
      const p = progress(latest.current, Date.now());
      if (coords.length) car?.setLngLat(pointAlong(coords, p));
      const now = Date.now();
      if (now - lastWrite >= 1000 || !moving()) {
        fig.dataset.progress = p.toFixed(2);
        lastWrite = now;
      }
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      clearInterval(timer);
      frame = 0;
      timer = undefined;
      fig.dataset.animating = "false";
    };
    const start = () => {
      tick();
      if (!car || stopped || !moving()) {
        if (!frame && !timer) fig.dataset.animating = "false";
        return;
      }
      if (frame || timer) return;
      fig.dataset.animating = "true";
      if (reduced) {
        timer = setInterval(() => {
          tick();
          if (!moving() || stopped) stop();
        }, 10_000);
      } else {
        const loop = () => {
          tick();
          if (moving() && !stopped) frame = requestAnimationFrame(loop);
          else stop();
        };
        frame = requestAnimationFrame(loop);
      }
    };

    (async () => {
      const res = await fetch(`/routes/${city.toLowerCase()}.json`);
      if (!res.ok) return;
      const routes: Route[] = (await res.json()).routes;
      if (stopped || !routes.length) return;
      const route = pick(id, routes);
      coords = route.coordinates;
      fig.dataset.route = String(routes.indexOf(route));
      tick(); // progress is set even when the map fails to start

      try {
        const { Map, Marker, LngLatBounds, setWorkerUrl } = await import("maplibre-gl");
        if (stopped) return;
        // The bundled chunk cannot find maplibre's worker beside itself, so serve it from public/.
        // shortcut: public/maplibre-gl-worker.mjs is a copy of node_modules/maplibre-gl/dist, re-copy it when upgrading maplibre-gl.
        setWorkerUrl("/maplibre-gl-worker.mjs");
        const bounds = coords.reduce((b, c) => b.extend(c), new LngLatBounds(coords[0], coords[0]));
        map = new Map({
          container: box.current!,
          style: STYLE,
          bounds,
          fitBoundsOptions: { padding: chat ? 36 : 64, animate: false },
          attributionControl: { compact: true },
          scrollZoom: !chat,
          dragRotate: false,
          pitchWithRotate: false,
        });
        map.once("idle", () => {
          fig.dataset.loaded = "true";
        });
        map.on("load", () => {
          map!.addSource("route", { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } } });
          map!.addLayer({
            id: "route",
            type: "line",
            source: "route",
            layout: { "line-cap": "round", "line-join": "round" },
            paint: { "line-color": INK, "line-width": 5 },
          });
        });
        new Marker({ element: markerEl("store", roots) }).setLngLat(coords[0]).addTo(map);
        new Marker({ element: markerEl("home", roots) }).setLngLat(coords[coords.length - 1]).addTo(map);
        car = new Marker({ element: markerEl("car", roots) }).setLngLat(pointAlong(coords, progress(latest.current, Date.now()))).addTo(map);
        restart.current = start;
        start();
      } catch {
        // No WebGL (or the map failed to start): the figure, caption and data attributes stay.
      }
    })();

    return () => {
      stopped = true;
      stop();
      restart.current = () => {};
      map?.remove();
      // Unmount the marker icons after this commit; unmounting a root during a React render warns.
      setTimeout(() => roots.forEach((r) => r.unmount()));
    };
  }, [city, id, chat]);

  const a = order.delivery_address;
  const addr = a.address_text ? `${a.address_text}, ${a.city}` : a.city;
  return (
    <figure ref={figure} className={`overflow-hidden rounded-card border-2 border-ink-900 bg-white shadow-card ${className}`}>
      <div
        role="img"
        aria-label={`Route from ${order.restaurant.name} to ${addr}. Status: ${statusLabel(order.status)}.`}
        className={`relative bg-surface-50 ${chat ? "aspect-video" : "h-[24rem] lg:h-[34rem]"}`}
      >
        {/* size-full, not absolute: maplibre's unlayered CSS forces position: relative on the container. */}
        <div ref={box} className="size-full" />
      </div>
      <figcaption className="border-t-2 border-ink-900 px-4 py-2.5 text-meta text-ink-600">
        Demo route. The car follows the order status, not a live location.
      </figcaption>
    </figure>
  );
}
