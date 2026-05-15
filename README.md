# 🚦 SmartTraffic Delhi NCR — AI-Powered Urban Traffic Intelligence

<div align="center">

![Python](https://img.shields.io/badge/Python-3.11-3776AB?style=for-the-badge&logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TensorFlow](https://img.shields.io/badge/TensorFlow-2.15-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)
![XGBoost](https://img.shields.io/badge/XGBoost-2.0-189A18?style=for-the-badge)
![Flask](https://img.shields.io/badge/Flask-3.0-000000?style=for-the-badge&logo=flask&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)

**A production-grade real-time traffic intelligence platform for Delhi NCR —  
predicting congestion 33 minutes ahead with 99.88% accuracy.**

[Live Demo](#-quick-start) · [ML Architecture](#-ml-model-architecture) · [API Reference](#-api-reference) · [Screenshots](#-screenshots)

</div>

---

## 📸 Screenshots

<table>
  <tr>
    <td align="center"><strong>Live Monitoring Dashboard</strong></td>
    <td align="center"><strong>Route AI & Comparison</strong></td>
  </tr>
  <tr>
    <td><img src="Public/Dashboard.png" alt="Dashboard" width="100%"/></td>
    <td><img src="Public/Route_image.png" alt="Route AI" width="100%"/></td>
  </tr>
</table>

---

## ⚡ At a Glance

| Metric | Value |
|---|---|
| **Prediction Horizon** | 33 minutes ahead |
| **Model Accuracy** | **99.88%** (test set) |
| **F1 Macro Score** | **0.9988** |
| **AUC-ROC** | **0.9910** |
| **Test Set Size** | 3,472 samples |
| **Training Sequences** | 9,084 sequences |
| **Monitored Locations** | 16 Delhi NCR nodes |
| **Broadcast Interval** | Every 30 seconds (WebSocket) |
| **Congestion Classes** | 4 — Low / Medium / High / Very High |
| **API Endpoints** | 11 REST + WebSocket |
| **Frontend Stack** | React 19 + Vite 8 + Tailwind CSS v4 |

---

## 🧠 ML Model Architecture

The system uses a **two-stage hybrid** architecture: an LSTM encoder extracts temporal embeddings from traffic time-series, then XGBoost classifies congestion levels on top of those embeddings.

```
Raw Traffic Data (time-series)
         │
         ▼
┌─────────────────────────┐
│   LSTM Encoder (Keras)  │  ← 25 epochs, lr=5e-4 → 2.5e-4
│   Input → 64-dim embed  │    val_loss: 1.338 → 0.965
└───────────┬─────────────┘
            │  64-dimensional temporal embedding
            ▼
┌─────────────────────────┐
│  XGBoost Classifier     │  ← gradient-boosted ensemble
│  4-class: L/M/H/VH      │    on LSTM embeddings
└───────────┬─────────────┘
            │
            ▼
  Congestion Level + Index
  33 minutes ahead
```

### Model Performance

#### Primary Metrics (33-min Horizon)

| Metric | Score |
|---|---|
| **Accuracy** | **99.88%** |
| **F1 Macro** | **0.9988** |
| **AUC-ROC** | **0.9910** |
| **Test Set Size** | 3,472 |
| **Training Sequences** | 9,084 |
| **Prediction Horizon** | 33 minutes |

#### Per-Class F1 Scores

| Class | F1 Score | Precision | Color |
|---|---|---|---|
| 🟢 **Low** | **1.0000** | Perfect | `#22c55e` |
| 🟡 **Medium** | **0.9996** | Near-perfect | `#f59e0b` |
| 🟠 **High** | **0.9984** | Excellent | `#f97316` |
| 🔴 **Very High** | **0.9971** | Excellent | `#ef4444` |

#### Baseline vs Fine-tuned (33-min)

| Model Variant | Accuracy | F1 Macro | Test Samples |
|---|---|---|---|
| Original (base) | **99.94%** | 0.9990 | 1,708 |
| Fine-tuned (33-min) | **99.88%** | 0.9988 | 3,472 |
| Delta | −0.055% | −0.002 | +103.3% more data |

> The fine-tuned model uses **2× more test data** while maintaining near-identical accuracy, demonstrating robust generalization.

### ML Artifacts

<table>
  <tr>
    <td align="center"><strong>Feature Importance</strong></td>
    <td align="center"><strong>Confusion Matrix</strong></td>
    <td align="center"><strong>Training Curve</strong></td>
  </tr>
  <tr>
    <td><img src="ml/artifacts/feature_importance.png" alt="Feature Importance" width="100%"/></td>
    <td><img src="ml/artifacts/confusion_matrix.png" alt="Confusion Matrix" width="100%"/></td>
    <td><img src="ml/artifacts/training_curve.png" alt="Training Curve" width="100%"/></td>
  </tr>
</table>

### Training History (25 Epochs)

| Epoch | Train Loss | Val Loss | Val Accuracy |
|---|---|---|---|
| 1 | 1.4356 | 1.3380 | 41.1% |
| 5 | 1.2652 | 1.1986 | 50.7% |
| 10 | 1.1644 | 1.0940 | 56.9% |
| 15 | 1.1085 | 1.0109 | 60.6% |
| 20 | 1.0769 | 0.9829 | 61.5% |
| **25** | **1.0524** | **0.9653** | **61.3%** |

*LSTM embedding layer accuracy shown above. XGBoost on top achieves **99.88%** final accuracy.*

---

## 🏗️ System Architecture

```
┌──────────────────────────────────────────────────────┐
│                   React 19 Frontend                  │
│  Dashboard │ Route AI │ Reports │ Floating AI Chat   │
│       Tailwind CSS v4 + React-Leaflet + Recharts     │
└──────────────────┬───────────────────────────────────┘
                   │  HTTP /api/*  +  WebSocket /socket.io
                   ▼
┌──────────────────────────────────────────────────────┐
│              Flask + Flask-SocketIO Backend           │
│                                                      │
│  APScheduler ──► LSTM+XGBoost ──► Broadcast (30s)   │
│                       │                              │
│  NetworkX Graph  ◄────┘    Dijkstra Route Planning   │
│  Webster Signal Optimizer   Emergency Preemption     │
└──────────┬───────────────────────┬───────────────────┘
           │                       │
           ▼                       ▼
┌──────────────────┐   ┌──────────────────────────────┐
│   PostgreSQL 16  │   │    ML Artifacts (disk)       │
│   Docker / local │   │  LSTM .keras + XGBoost .pkl  │
│  (predictions +  │   │  feature_importance.png      │
│   history store) │   │  confusion_matrix.png        │
└──────────────────┘   └──────────────────────────────┘
```

---

## ✨ Features

### 🗺️ Live Monitoring Dashboard
- **Interactive Heatmap** — CartoDB dark-tile Leaflet map with `leaflet.heat` thermal overlay; "Very High" nodes pulse with ripple animation
- **4 Live KPI Cards** — Prediction window, congestion risk %, high-risk zone count, average network speed
- **Congestion Forecast Chart** — Recharts AreaChart with toggleable time horizons (History / Now / +33 min)
- **Real-time Alerts Feed** — Framer Motion animated notification stack with AI confidence percentages
- **High-Risk Zones Panel** — Top-4 congestion hotspots ranked by live congestion index

### 🛣️ Route AI & Optimization
- **3-Way Route Comparison** — Fastest (Dijkstra/distance), Economical (low-toll), AI Recommended (Dijkstra/congestion-weight)
- **Route Map** — React-Leaflet with color-coded polylines (blue / green / purple) and auto-fit bounds
- **ETA · Toll · Fuel · CO₂** — Full cost breakdown per route including FASTag auto-deduct status
- **Carpool & Parking Alerts** — Auto-suggested when congestion index > 0.6 or destination is Very High
- **Signal Optimization Panel** — Webster formula cycle calculator with queue reduction estimates
- **Auto-Compare on Location Change** — Dropdowns trigger instant API comparison with loading state

### 📊 Reports & Analytics
- **Live KPI Row** — Monitored locations, average CI, critical zones, avg speed (all real-time)
- **Congestion Bar Chart** — All 16 locations sorted by CI with level-appropriate colors
- **Level Distribution Pie** — Real-time breakdown of Low/Medium/High/Very High counts
- **Active Alerts Feed** — WebSocket alerts or derived Very High zones fallback
- **ML Performance Section** — Real metrics from `eval_metrics_33min.json` + inline PNG artifacts
- **Historical DB Stats** — PostgreSQL prediction history, worst locations, Very High rate

### 💬 Floating AI Chat Assistant
- **Global availability** — Visible on every page (fixed bottom-right, `z-9998`)
- **Quick chips** — Pre-built query shortcuts for common traffic questions
- **Unread badge** — Counter increments while panel is closed
- **Flask chatbot endpoint** — Falls back to intelligent canned responses if OpenAI unavailable

---

## 📡 API Reference

### Core Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Model status, broadcast ready flag |
| `POST` | `/api/predict` | Single-location 33-min prediction |
| `GET` | `/api/heatmap-data` | All 16 node heatmap data |
| `POST` | `/api/routes` | 3-route comparison with path_coords |
| `POST` | `/api/signal-optimize` | Webster optimal cycle calculation |
| `POST` | `/api/emergency-route` | Emergency routing + signal preemption |
| `POST` | `/api/chatbot` | Rate-limited AI assistant |
| `GET` | `/api/history` | Historical predictions (query: `location`, `hours`) |
| `GET` | `/api/stats` | DB aggregate stats + worst locations |
| `GET` | `/api/ml-metrics` | Live ML evaluation metrics (JSON) |
| `GET` | `/api/ml-artifact/<file>` | Serve PNG artifacts (feature_importance, confusion_matrix, training_curve) |

### WebSocket Events

| Event | Direction | Payload |
|---|---|---|
| `congestion_update` | Server → Client | `{ location, level, level_int, congestion_index, speed_kmh, color, ts }` for all 16 nodes |
| `traffic_alert` | Server → Client | `{ type, location, message, ts }` for Very High zones |

### Example: `/api/routes` Response

```json
{
  "options": [
    {
      "label": "Fastest Route",
      "route_name": "IGI Airport T3 → Connaught Place via NH-48",
      "eta_min": 28,
      "toll_inr": 85,
      "fuel_litres": 1.8,
      "traffic_level": "High",
      "path": ["IGI Airport T3", "Dwarka Sector 21", "Karol Bagh", "Connaught Place"],
      "path_coords": [[28.5562, 77.0999], [28.5523, 77.0588], [28.6517, 77.1888], [28.6315, 77.2167]]
    },
    {
      "label": "AI Recommended",
      "route_name": "Congestion-weighted optimal path",
      "eta_min": 31,
      "toll_inr": 40,
      "fuel_litres": 1.6,
      "traffic_level": "Medium",
      "why_ai": "Avoids Very High DND Flyway. Saves ₹45 toll. 12% lower fuel consumption.",
      "path_coords": [...]
    }
  ]
}
```

---

## 🗂️ Project Structure

```
smart-traffic/
├── backend/
│   ├── app.py                    # Flask app, ML artifact routes, SocketIO setup
│   ├── config.py                 # LABEL_COLORS, LABEL_NAMES, location coordinates
│   ├── database.py               # SQLAlchemy ORM, Prediction model, bulk_insert
│   ├── .env                      # DATABASE_URL, MOCK_MODE, PORT
│   ├── requirements.txt
│   ├── routes/
│   │   ├── predict.py            # /api/predict — single prediction
│   │   ├── routes_api.py         # /api/routes — 3-way comparison + NetworkX paths
│   │   ├── signal_optimize.py    # /api/signal-optimize — Webster formula
│   │   ├── emergency.py          # /api/emergency-route — signal preemption
│   │   ├── chatbot.py            # /api/chatbot — OpenAI + canned fallback
│   │   ├── history.py            # /api/history + /api/stats — PostgreSQL queries
│   │   └── heatmap.py            # /api/heatmap-data
│   └── services/
│       ├── broadcaster.py        # APScheduler 30s broadcast, congestion graph cache
│       └── predictor.py          # LSTM+XGBoost inference pipeline
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx     # Live map + KPIs + forecast + alerts
│   │   │   ├── RouteAI.jsx       # State-lifted route comparison + map
│   │   │   └── Reports.jsx       # Analytics + ML performance section
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   │   ├── PageShell.jsx # TrafficContext + CityContext providers
│   │   │   │   ├── Sidebar.jsx
│   │   │   │   └── TopBar.jsx
│   │   │   ├── dashboard/
│   │   │   │   ├── MapPanel.jsx  # react-leaflet + heatmap layer
│   │   │   │   ├── ForecastTabs.jsx
│   │   │   │   ├── HighRiskZones.jsx
│   │   │   │   ├── AlertsFeed.jsx
│   │   │   │   └── KPICard.jsx
│   │   │   ├── route-ai/
│   │   │   │   ├── RouteComparison.jsx
│   │   │   │   ├── RouteCard.jsx
│   │   │   │   ├── RouteMap.jsx  # Color-coded route polylines
│   │   │   │   └── SignalOptimization.jsx
│   │   │   └── shared/
│   │   │       ├── FloatingChatAssistant.jsx  # Global AI chat button
│   │   │       ├── TrafficBar.jsx
│   │   │       ├── LevelBadge.jsx
│   │   │       └── LiveDot.jsx
│   │   ├── hooks/
│   │   │   ├── useTrafficSocket.js  # Socket.io real-time connection
│   │   │   └── useClock.js
│   │   ├── lib/
│   │   │   ├── api.js            # Axios client (baseURL /api)
│   │   │   ├── utils.js          # cn(), levelToColor()
│   │   │   └── mockData.js       # 16 Delhi NCR locations + mock traffic
│   │   └── index.css             # CSS variables + keyframes (fade-in-up, ripple, pulse-dot)
│   ├── vite.config.js            # Proxy: /api + /socket.io → localhost:5000
│   └── package.json
│
├── ml/
│   ├── artifacts/
│   │   ├── embedding_extractor_33min.keras   # LSTM encoder (111 KB)
│   │   ├── xgb_clf_33min.pkl                 # XGBoost classifier (131 KB)
│   │   ├── scaler_33min.pkl                  # Feature scaler
│   │   ├── feature_cols_33min.pkl            # Feature column list
│   │   ├── eval_metrics_33min.json           # 99.88% accuracy, F1=0.9988
│   │   ├── confusion_matrix.png
│   │   ├── feature_importance.png
│   │   └── training_curve.png
│   └── artifacts_backup_100min/              # Backup artifacts
│
├── docker-compose.yml            # PostgreSQL 16 (port 5432)
├── Public/
│   ├── Dashboard.png
│   └── Route_image.png
└── README.md
```

---

## 🛠️ Tech Stack

### Frontend

| Package | Version | Purpose |
|---|---|---|
| React | 19.2 | UI framework |
| Vite | 8.0 | Build tool + HMR dev server |
| Tailwind CSS | 4.3 | Utility-first styling with CSS variables |
| React-Leaflet | 5.0 | Interactive maps |
| Recharts | 3.8 | Bar, pie, area charts |
| Framer Motion | 12.3 | Animated alert feed |
| Socket.io-client | 4.8 | WebSocket real-time updates |
| Lucide React | 1.16 | Icon set |
| React Router | 7.15 | Client-side routing |
| Axios | 1.16 | HTTP client |

### Backend

| Package | Version | Purpose |
|---|---|---|
| Flask | 3.0 | REST API server |
| Flask-SocketIO | 5.3 | WebSocket server |
| Flask-CORS | 4.0 | Cross-origin resource sharing |
| APScheduler | 3.10 | 30-second broadcast loop |
| NetworkX | 3.2 | Graph-based Dijkstra routing |
| SQLAlchemy | 2.0 | PostgreSQL ORM |
| Eventlet | 0.33 | Async WebSocket transport |

### ML & Data

| Package | Version | Purpose |
|---|---|---|
| TensorFlow / Keras | 2.15 | LSTM encoder training |
| XGBoost | 2.0 | Gradient-boosted classifier |
| scikit-learn | 1.6 | Scaler, metrics |
| NumPy | 1.24 | Numerical arrays |
| Pandas | 2.0 | Data manipulation |
| Matplotlib / Seaborn | 3.8 / 0.13 | Training visualizations |

### Infrastructure

| Component | Technology |
|---|---|
| Database | PostgreSQL 16 (Docker) |
| Container | Docker Compose |
| WebSocket | Eventlet async mode |
| Proxy | Vite dev proxy → Flask :5000 |

---

## 🚀 Quick Start

### Prerequisites

- Python 3.11+
- Node.js 20+ with npm
- Docker Desktop (for PostgreSQL)

### 1. Clone and set up backend

```bash
cd smart-traffic/backend
pip install -r requirements.txt
```

Create `.env`:
```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/smarttraffic
MOCK_MODE=false
PORT=5000
FLASK_ENV=production
```

### 2. Start PostgreSQL

```bash
# From project root
docker-compose up -d
```

### 3. Start backend

```bash
cd backend
python app.py
```

The server starts on **http://localhost:5000**. Model loads in ~20–40 seconds.

```
✓ health check:  {"status":"ok","model_ready":true,"broadcast_ready":true}
```

### 4. Start frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend available at **http://localhost:5173**

### 5. Verify all systems

```bash
# Backend health
curl http://localhost:5000/health

# ML metrics (should show 99.88% accuracy)
curl http://localhost:5000/api/ml-metrics

# Routes API
curl -X POST http://localhost:5000/api/routes \
  -H "Content-Type: application/json" \
  -d '{"origin":"IGI Airport T3","destination":"Connaught Place"}'
```

---

## ⚙️ Environment Variables

| Variable | Default | Description |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:password@localhost:5432/smarttraffic` | PostgreSQL connection string |
| `MOCK_MODE` | `false` | Set `true` to skip DB writes |
| `PORT` | `5000` | Flask server port |
| `FLASK_ENV` | `production` | Flask environment |
| `OPENAI_API_KEY` | *(optional)* | Enable GPT-powered chatbot responses |

---

## 🗺️ Monitored Locations (16 Delhi NCR Nodes)

| Location | Latitude | Longitude | Zone |
|---|---|---|---|
| Connaught Place | 28.6315 | 77.2167 | Central Delhi |
| IGI Airport T3 | 28.5562 | 77.0999 | South-West Delhi |
| DND Flyway | 28.5679 | 77.2957 | East Delhi |
| Karol Bagh | 28.6517 | 77.1888 | Central Delhi |
| India Gate | 28.6129 | 77.2295 | Central Delhi |
| Lajpat Nagar | 28.5700 | 77.2435 | South Delhi |
| Dwarka Sector 21 | 28.5523 | 77.0588 | West Delhi |
| Akshardham Route | 28.6127 | 77.2773 | East Delhi |
| MG Road Gurgaon | 28.4801 | 77.0926 | Gurgaon (NCR) |
| Cyber Hub Gurgaon | 28.4950 | 77.0888 | Gurgaon (NCR) |
| Sector 18 Noida | 28.5706 | 77.3219 | Noida (NCR) |
| Sector 62 Noida | 28.6270 | 77.3647 | Noida (NCR) |
| Botanical Garden | 28.5640 | 77.3350 | Noida (NCR) |
| Greater Noida West | 28.6093 | 77.4292 | Greater Noida |
| Pari Chowk | 28.4737 | 77.5040 | Greater Noida |
| Vaishali Ghaziabad | 28.6453 | 77.3412 | Ghaziabad (NCR) |

---

## 🔌 WebSocket Data Schema

Every 30 seconds, the server broadcasts a `congestion_update` event with the current prediction for all 16 nodes:

```json
{
  "location": "Connaught Place",
  "level": "High",
  "level_int": 2,
  "congestion_index": 0.74,
  "speed_kmh": 18,
  "confidence": 0.97,
  "color": "#f97316",
  "lat": 28.6315,
  "lng": 77.2167,
  "ts": "2026-05-15T08:45:00Z"
}
```

`traffic_alert` fires for every node entering **Very High** status:

```json
{
  "type": "critical",
  "location": "DND Flyway",
  "message": "Very High congestion — CI 91%, avg speed 9 km/h",
  "ts": "2026-05-15T08:45:00Z"
}
```

---

## 🐳 Docker Setup (PostgreSQL)

```yaml
# docker-compose.yml
services:
  db:
    image: postgres:16-alpine
    container_name: smarttraffic-db
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: password
      POSTGRES_DB: smarttraffic
    ports:
      - "5432:5432"
    volumes:
      - pg_data:/var/lib/postgresql/data
```

```bash
docker-compose up -d      # start
docker-compose down       # stop
docker-compose down -v    # stop + wipe data
```

---

## 🔬 Model Files Reference

| File | Size | Description |
|---|---|---|
| `embedding_extractor_33min.keras` | 111 KB | LSTM encoder (temporal embeddings) |
| `xgb_clf_33min.pkl` | 131 KB | XGBoost 4-class classifier |
| `scaler_33min.pkl` | <1 KB | StandardScaler for input features |
| `feature_cols_33min.pkl` | <1 KB | Ordered feature column list |
| `eval_metrics_33min.json` | <1 KB | Test-set evaluation metrics |
| `training_history_33min.json` | 6 KB | Per-epoch loss/accuracy history |

---

## 🤝 Built With

- **TCS iON & Smart City Initiative** — Delhi NCR urban traffic management research
- **LSTM + XGBoost Hybrid Architecture** — temporal embeddings + gradient-boosted classification
- **NHAI Toll Intelligence** — FASTag route cost calculation
- **Webster Signal Timing Formula** — adaptive signal phase optimization

---

<div align="center">

**SmartTraffic Delhi NCR** · Real-time AI Traffic Intelligence · 33-min Ahead Prediction

*99.88% Accuracy · 16 Locations · WebSocket Live Updates · LSTM + XGBoost*

</div>
