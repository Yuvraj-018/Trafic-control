export const CITIES = [
  { id: "aligarh", name: "Aligarh", state: "UP", center: [27.8974, 78.0880], zoom: 13 },
  { id: "delhi", name: "New Delhi", state: "DL", center: [28.6139, 77.2090], zoom: 12 },
  { id: "noida", name: "Noida", state: "UP", center: [28.5355, 77.3910], zoom: 13 },
  { id: "gurugram", name: "Gurugram", state: "HR", center: [28.4595, 77.0266], zoom: 13 }
];

export const getMockTrafficForCity = (city) => {
  const [lat, lng] = city.center;
  return {
    "Main Corridor": { location: "Main Corridor", lat: lat + 0.002, lng: lng - 0.005, level: "High", level_int: 2, congestion_index: 0.78, confidence: 0.89, speed_kmh: 15, color: "#f0883e", intensity: 0.78, ts: new Date().toISOString() },
    "Cross Junction": { location: "Cross Junction", lat: lat + 0.006, lng: lng + 0.004, level: "High", level_int: 2, congestion_index: 0.74, confidence: 0.85, speed_kmh: 18, color: "#f0883e", intensity: 0.74, ts: new Date().toISOString() },
    "North Crossing": { location: "North Crossing", lat: lat + 0.015, lng: lng - 0.008, level: "Medium", level_int: 1, congestion_index: 0.51, confidence: 0.81, speed_kmh: 28, color: "#d29922", intensity: 0.51, ts: new Date().toISOString() },
    "South Bypass": { location: "South Bypass", lat: lat - 0.013, lng: lng - 0.012, level: "Low", level_int: 0, congestion_index: 0.22, confidence: 0.91, speed_kmh: 45, color: "#3fb950", intensity: 0.22, ts: new Date().toISOString() },
    "Central Avenue": { location: "Central Avenue", lat: lat - 0.005, lng: lng + 0.013, level: "Very High", level_int: 3, congestion_index: 0.91, confidence: 0.87, speed_kmh: 9, color: "#f85149", intensity: 0.91, ts: new Date().toISOString() },
    "East Circle": { location: "East Circle", lat: lat - 0.009, lng: lng - 0.018, level: "Medium", level_int: 1, congestion_index: 0.48, confidence: 0.83, speed_kmh: 31, color: "#d29922", intensity: 0.48, ts: new Date().toISOString() },
  };
};

export const MOCK_ROUTES = [
  { label: "Fastest Route", route_name: "NH-19 via Mathura bypass", eta_min: 48, distance_km: 54, toll_inr: 135, fuel_litres: 3.8, traffic_level: "Medium", co2_kg: 8.9, color: "#58a6ff", coords: [[27.8974, 78.0880], [27.72, 77.68]] },
  { label: "Economical Route", route_name: "SH-33 toll-free via Hathras", eta_min: 62, distance_km: 68, toll_inr: 0, fuel_litres: 4.5, traffic_level: "Low", co2_kg: 10.5, color: "#3fb950", coords: [[27.8974, 78.0880], [27.59, 77.83]] },
  { label: "AI Recommended", route_name: "NH-19 partial + Govardhan bypass", eta_min: 52, distance_km: 57, toll_inr: 60, fuel_litres: 3.2, traffic_level: "Low", co2_kg: 7.5, color: "#a855f7", why_ai: "Avoids Very High congestion on GT Road predicted in next 45 min. Saves ₹75 vs fastest with only 4 min extra.", coords: [[27.8974, 78.0880], [27.65, 77.72]] },
];
