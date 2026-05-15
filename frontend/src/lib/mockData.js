export const DELHI_LOCATIONS = [
  { name: "Connaught Place",    lat: 28.6315, lng: 77.2167 },
  { name: "IGI Airport T3",     lat: 28.5562, lng: 77.0999 },
  { name: "DND Flyway",         lat: 28.5679, lng: 77.2957 },
  { name: "Karol Bagh",         lat: 28.6517, lng: 77.1888 },
  { name: "India Gate",         lat: 28.6129, lng: 77.2295 },
  { name: "Lajpat Nagar",       lat: 28.5700, lng: 77.2435 },
  { name: "Dwarka Sector 21",   lat: 28.5523, lng: 77.0588 },
  { name: "Akshardham Route",   lat: 28.6127, lng: 77.2773 },
  { name: "MG Road Gurgaon",    lat: 28.4801, lng: 77.0926 },
  { name: "Cyber Hub Gurgaon",  lat: 28.4950, lng: 77.0888 },
  { name: "Sector 18 Noida",    lat: 28.5706, lng: 77.3219 },
  { name: "Sector 62 Noida",    lat: 28.6270, lng: 77.3647 },
  { name: "Botanical Garden",   lat: 28.5640, lng: 77.3350 },
  { name: "Greater Noida West", lat: 28.6093, lng: 77.4292 },
  { name: "Pari Chowk",         lat: 28.4737, lng: 77.5040 },
  { name: "Vaishali Ghaziabad", lat: 28.6453, lng: 77.3412 },
];

export const CITIES = [
  { id: "delhi-ncr", name: "Delhi NCR", state: "IN", center: [28.5921, 77.2290], zoom: 11 },
];

const LEVEL_META = [
  { level: "High",      level_int: 2, ci: 0.74, speed: 18, color: "#f97316" },
  { level: "Medium",    level_int: 1, ci: 0.51, speed: 28, color: "#f59e0b" },
  { level: "Very High", level_int: 3, ci: 0.91, speed: 9,  color: "#ef4444" },
  { level: "Medium",    level_int: 1, ci: 0.51, speed: 28, color: "#f59e0b" },
  { level: "Low",       level_int: 0, ci: 0.22, speed: 45, color: "#22c55e" },
  { level: "High",      level_int: 2, ci: 0.74, speed: 18, color: "#f97316" },
  { level: "Medium",    level_int: 1, ci: 0.48, speed: 31, color: "#f59e0b" },
  { level: "Low",       level_int: 0, ci: 0.22, speed: 45, color: "#22c55e" },
  { level: "High",      level_int: 2, ci: 0.78, speed: 15, color: "#f97316" },
  { level: "Medium",    level_int: 1, ci: 0.51, speed: 28, color: "#f59e0b" },
  { level: "Low",       level_int: 0, ci: 0.22, speed: 42, color: "#22c55e" },
  { level: "High",      level_int: 2, ci: 0.74, speed: 18, color: "#f97316" },
  { level: "Very High", level_int: 3, ci: 0.91, speed: 9,  color: "#ef4444" },
  { level: "Medium",    level_int: 1, ci: 0.51, speed: 28, color: "#f59e0b" },
  { level: "Low",       level_int: 0, ci: 0.25, speed: 40, color: "#22c55e" },
  { level: "High",      level_int: 2, ci: 0.68, speed: 20, color: "#f97316" },
];

export const getMockTrafficForCity = (_city) => {
  return Object.fromEntries(
    DELHI_LOCATIONS.map((loc, i) => {
      const m = LEVEL_META[i];
      return [loc.name, {
        location: loc.name,
        lat: loc.lat,
        lng: loc.lng,
        level: m.level,
        level_int: m.level_int,
        congestion_index: m.ci,
        confidence: 0.85,
        speed_kmh: m.speed,
        color: m.color,
        intensity: m.ci,
        ts: new Date().toISOString(),
      }];
    })
  );
};

export const MOCK_ROUTES = [
  {
    label: "Fastest Route",
    route_name: "NH-48 via Dwarka Expressway",
    eta_min: 28,
    distance_km: 22,
    toll_inr: 85,
    fuel_litres: 1.8,
    traffic_level: "Medium",
    co2_kg: 2.1,
    color: "#3b82f6",
    coords: [[28.5562, 77.0999], [28.6315, 77.2167]],
  },
  {
    label: "Economical Route",
    route_name: "NH-19 via Noida Expressway",
    eta_min: 38,
    distance_km: 30,
    toll_inr: 0,
    fuel_litres: 2.2,
    traffic_level: "Low",
    co2_kg: 2.8,
    color: "#22c55e",
    coords: [[28.5562, 77.0999], [28.6315, 77.2167]],
  },
  {
    label: "AI Recommended",
    route_name: "NH-48 partial + Cyber City bypass",
    eta_min: 32,
    distance_km: 24,
    toll_inr: 40,
    fuel_litres: 1.6,
    traffic_level: "Low",
    co2_kg: 1.9,
    color: "#a855f7",
    why_ai: "Avoids Very High congestion on Dwarka Sector 21 predicted in next 33 min. Saves ₹45 vs fastest with only 4 min extra.",
    coords: [[28.5562, 77.0999], [28.4950, 77.0888], [28.6315, 77.2167]],
  },
];
