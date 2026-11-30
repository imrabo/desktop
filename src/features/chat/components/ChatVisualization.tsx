import { useMemo } from "react";
import { MapContainer, TileLayer, CircleMarker, Popup } from "react-leaflet";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { LatLngExpression } from "leaflet";
import "leaflet/dist/leaflet.css";

type MapPayload = { center: [number, number]; zoom?: number; markers?: Array<{ lat: number; lng: number; label?: string }> };
type ChartPayload = { chartType: "bar" | "line"; data: Array<{ x: string | number; y: number }> };

function parsePayload<T>(source: string): T | null {
  try { return JSON.parse(source) as T; } catch { return null; }
}

export function ChatVisualization({ type, source }: { type: "osm-map" | "chart"; source: string }) {
  const map = useMemo(() => parsePayload<MapPayload>(source), [source]);
  const chart = useMemo(() => parsePayload<ChartPayload>(source), [source]);
  if (type === "osm-map") {
    if (!map || !Array.isArray(map.center) || map.center.length !== 2 || !map.center.every(Number.isFinite)) return <p className="rounded-lg border p-3 text-xs text-muted-foreground">Map data could not be parsed.</p>;
    const center: LatLngExpression = map.center;
    const markers = (map.markers ?? []).filter((marker) => Number.isFinite(marker.lat) && Number.isFinite(marker.lng));
    return <div className="my-3 overflow-hidden rounded-xl border"><div className="h-[280px] w-full"><MapContainer center={center} zoom={map.zoom ?? 12} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />{markers.map((marker, index) => <CircleMarker key={index} center={[marker.lat, marker.lng]} radius={7}><Popup>{marker.label ?? `Location ${index + 1}`}</Popup></CircleMarker>)}</MapContainer></div><p className="border-t bg-muted/40 px-3 py-1.5 text-[10px] text-muted-foreground">OpenStreetMap contributors</p></div>;
  }
  if (!chart || !Array.isArray(chart.data) || !chart.data.length || !chart.data.every((item) => item && typeof item.y === "number")) return <p className="rounded-lg border p-3 text-xs text-muted-foreground">Chart data could not be parsed.</p>;
  return <div className="my-3 h-[280px] w-full rounded-xl border bg-card p-3"><ResponsiveContainer width="100%" height="100%">{chart.chartType === "line" ? <LineChart data={chart.data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="x" /><YAxis /><Tooltip /><Line type="monotone" dataKey="y" stroke="var(--primary)" strokeWidth={2} /></LineChart> : <BarChart data={chart.data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="x" /><YAxis /><Tooltip /><Bar dataKey="y" fill="var(--primary)" radius={[5, 5, 0, 0]} /></BarChart>}</ResponsiveContainer></div>;
}
