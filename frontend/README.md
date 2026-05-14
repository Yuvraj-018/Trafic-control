# SmartTraffic Delhi NCR - AI Dashboard 🚦

A production-ready, highly responsive frontend MVP for the SmartTraffic Delhi NCR dashboard. Built for live hackathon judging, this dashboard provides a comprehensive view of real-time city traffic, AI-optimized route comparisons, and an interactive conversational assistant.

## 📸 Screenshots

### Live Monitoring Dashboard
![Live Dashboard](./Public/Dashboard.png)

### Route AI & Comparison
![Route AI](./Public/Route_image.png)

---

## 🚀 Core Features

### 1. Live Monitoring Dashboard (`/dashboard`)
*   **Dynamic Interactive Map:** Powered by `react-leaflet` with CartoDB dark tiles. Features dynamic center mapping based on the active city, rendering traffic intersection hotspots with "Very High" severity ripple animations and a thermal `leaflet.heat` congestion layer.
*   **Live KPI Metrics:** Four dedicated cards displaying Prediction Windows, Congestion Risks, High-Risk Zones, and Emergency Reroutes.
*   **Congestion Forecast Chart:** Interactive `recharts` AreaChart projecting traffic density with toggleable time horizons (Now, +30 min, +60 min).
*   **Real-time Alerts Feed:** Animated notification stack (`framer-motion`) displaying critical alerts with AI confidence ratings.

### 2. Route AI & Optimization (`/route-ai`)
*   **Smart Route Comparison:** Evaluates multiple routes (Standard vs. AI Recommended) highlighting ETA, toll costs, CO2 emissions, and a multi-segment visual traffic bar. Recommended routes feature a distinct AI-glow effect.
*   **Signal Optimization Panel:** Displays live adjustments to traffic light nodes (e.g., extending green lights to clear queues) with predicted time savings.
*   **Conversational Chat Assistant:** A fully functional chat interface mock featuring real-time typing indicators, auto-scrolling message history, and intelligent quick-reply chips for rapid execution.

### 3. Global Architecture & Mock Data Engine
*   **Dynamic City Context:** Instantly switch between locations (e.g., Aligarh, New Delhi, Noida) from the TopBar. The entire dashboard—including map coordinates, hotspot markers, and high-risk lists—re-calculates and updates instantly via React Context.
*   **Robust Fallback System:** Operates seamlessly offline. The `mockData.js` engine mathematically generates traffic congestion points clustered around the selected city's exact coordinates to ensure a flawless demonstration.
*   **Deep Charcoal Theme:** Built with Tailwind CSS, strictly enforcing a unified, dark-mode design system with custom variables and animations.

## 🛠️ Tech Stack

*   **Framework:** React 19 + Vite
*   **Styling:** Tailwind CSS + Custom CSS Variables
*   **Mapping:** Leaflet + React-Leaflet + Leaflet-Heat
*   **Charts:** Recharts
*   **Animations:** Framer Motion
*   **Icons:** Lucide React
*   **Routing:** React Router v7
*   **Real-time:** Socket.io-client

## 🏃‍♂️ How to Run Locally

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Start the Development Server**
   ```bash
   npm run dev
   ```

3. **Build for Production**
   ```bash
   npm run build
   ```
