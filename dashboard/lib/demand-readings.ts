export type DemandReading = {
  timestamp: string;
  demand: number;
  forecast: number | null;
};

export async function fetchDemandReadings(window: "24h" | "30d" | "12m", signal: AbortSignal) {
  const response = await fetch(`/api/demand/history?window=${window}`, { signal });
  if (!response.ok) {
    throw new Error("Demand readings unavailable");
  }
  const data: { readings: DemandReading[] } = await response.json();
  return data.readings;
}
