# 🌾 Holdfast — The Planting-Day Decision Agent for Alexa+

> **Precision Agriculture Space Weather & GPS Scintillation Advisor**  
> An open-source, serverless decision agent built for **Alexa+**, **AWS Serverless**, and the **Model Context Protocol (MCP)** to protect precision planting rigs from solar storms and ionospheric GPS auto-steer drift.

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green.svg)](https://nodejs.org/)
[![AWS Lambda](https://img.shields.io/badge/AWS-Lambda%20Serverless-orange.svg)](https://aws.amazon.com/lambda/)
[![Amazon DynamoDB](https://img.shields.io/badge/Amazon-DynamoDB-blueviolet.svg)](https://aws.amazon.com/dynamodb/)
[![Google Gemini](https://img.shields.io/badge/Google-Gemini%202.5%20Flash-4285F4.svg)](https://ai.google.dev/)
[![NOAA SWPC](https://img.shields.io/badge/NOAA-SWPC%20Live%20Telemetry-cyan.svg)](https://www.swpc.noaa.gov/)
[![React 19](https://img.shields.io/badge/React-19.0-61DAFB.svg)](https://react.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind-CSS%20v4-38B2AC.svg)](https://tailwindcss.com/)

---

## 📑 Table of Contents
1. [The Real-World Problem](#-the-real-world-problem)
2. [The Solution: Holdfast](#-the-solution-holdfast)
3. [System Architecture](#-system-architecture)
4. [Scientific Rigor & Physics Engine](#-scientific-rigor--physics-engine)
5. [Key Capabilities](#-key-capabilities)
6. [How to Verify NOAA SWPC Real-Time Data](#-how-to-verify-noaa-swpc-real-time-data)
7. [Repository Structure](#-repository-structure)
8. [Quickstart & Local Setup](#-quickstart--local-setup)
9. [Running Test Suites](#-running-test-suites)
10. [AWS Cloud Deployment](#-aws-cloud-deployment)
11. [Hackathon Track Alignment](#-hackathon-track-alignment)
12. [License](#-license)

---

## 🌟 The Real-World Problem

Modern precision agriculture relies on **RTK (Real-Time Kinematic) dual-frequency GPS receivers** mounted on autonomous tractors (e.g., John Deere StarFire, Trimble AgGPS) to plant crops in millimeter-accurate rows ($\le 1.2\text{ in}$ error). 

Traditional weather forecasts only predict atmospheric weather (rain, wind, temperature). They are blind to **Space Weather**:
- When coronal mass ejections (CMEs) and solar flares erupt from the Sun, billions of tons of magnetized plasma strike Earth's magnetosphere.
- Energetic solar particles plunge along magnetic field lines into the upper atmosphere ($60\text{--}1000\text{ km}$ altitude), dramatically ionizing the **F2 ionospheric layer**.
- This generates severe **Total Electron Content (TEC)** spikes and spatial electron density gradients.
- When satellite radio carrier waves ($1575.42\text{ MHz}$) pass through this plasma, they suffer rapid phase scintillation.
- RTK receivers lose carrier phase integer lock (**Cycle Slip**), forcing tractors from sub-inch `RTK_FIXED` down to autonomous wandering drift ($10\text{ to }32+\text{ inches}$).

> **Case in Point — The May 10–11, 2024 G5 Solar Storm:**  
> During the peak of spring planting, an extreme geomagnetic storm struck Earth. Across North America, RTK tractor guidance systems suddenly lost carrier lock. Tractors veered into ditches, overlapped seed passes, and caused tens of millions of dollars in wasted seed, fertilizer overlap, and field downtime. Farmers had no predictive early-warning tool to know whether it was safe to plant.

---

## 🚀 The Solution: Holdfast

**Holdfast** is an intelligent, voice-first decision agent for **Alexa+** that bridges real-time astrophysics with on-farm precision operations. 

Farmers speak naturally to Alexa from their kitchen or tractor cab:
> *"Alexa, can I plant the North Field today?"*  
> *"What is the solar Kp index right now?"*  
> *"How accurate will my tractor auto-steer be this afternoon?"*

Holdfast autonomously:
1. **Retrieves Farm Acreage & Crop:** Looks up field coordinates and crop parameters from **Amazon DynamoDB**.
2. **Ingests Live Space Weather:** Queries the **NOAA Space Weather Prediction Center (SWPC)** for live planetary magnetometer observations ($Kp$ index, NOAA $G0\text{--}G5$ scale).
3. **Executes Appleton-Hartree Plasma Physics:** Calculates geomagnetic dipole coordinates ($\Phi$), models local Total Electron Content ($\text{TECU}$), computes electromagnetic carrier phase delay, and detects RTK cycle-slip probability over a standard $12\text{ km}$ differential baseline.
4. **Synthesizes Spoken Advice via Google Gemini 2.5 Flash:** Provides actionable, grounded guidance in milliseconds:
   > *"Safe to plant. Ionospheric TEC is quiet (15.4 TECU, Geomag Lat: 12.8°). Tractor RTK auto-steer is FIXED with only 1.2 inches of residual drift."*

---

## 🏗️ System Architecture

```
                      ┌────────────────────────────────────────┐
                      │    Farmer Voice / Alexa+ Device        │
                      └──────────────────┬─────────────────────┘
                                         │ Web Speech / Audio
                                         ▼
                      ┌────────────────────────────────────────┐
                      │   Alexa+ Voice Station (Holdfast UI)   │
                      │  • Zero-Delay Web Speech Recognition   │
                      │  • 650ms Auto-Commit Silence Detector  │
                      │  • Full-Duplex Echo Prevention         │
                      └──────────────────┬─────────────────────┘
                                         │ POST / (JSON)
                                         ▼
                 ┌──────────────────────────────────────────────────┐
                 │       Serverless Engine (AWS Lambda / Node)      │
                 └──────────────┬───────────────────┬───────────────┘
                                │                   │
       ┌────────────────────────┴───────┐   ┌───────┴────────────────────────┐
       ▼                                ▼   ▼                                ▼
┌──────────────┐               ┌────────────────┐                   ┌────────────────┐
│  NOAA SWPC   │               │ Amazon DynamoDB│                   │ Google Gemini  │
│ Live Planetary               │ Farm Field     │                   │ 2.5 Flash      │
│ Magnetometer │               │ Registry       │                   │ Advisor Agent  │
│ JSON Feed    │               │ (Fields/Crops) │                   │ (Guardrailed)  │
└──────┬───────┘               └────────────────┘                   └────────────────┘
       │ Kp, time_tag
       ▼
┌──────────────────────────────────────────────────┐
│   Appleton-Hartree Plasma Physics Engine         │
│   • Dipole Geomagnetic Lat Transform (80.5° N)   │
│   • Diurnal Solar Photoionization Angle          │
│   • TECU Calculation: Δρ = (40.3 · TEC) / f²     │
│   • RTK Cycle-Slip Baseline Gradient (<2 mm/km)  │
└──────────────────────┬───────────────────────────┘
                       │
                       ▼
       Verdict & Spoken Actionable Decision
       • RTK_FIXED (≤ 1.2 in)   ──► SAFE TO PLANT
       • RTK_FLOAT (2 - 5 in)   ──► CAUTION ADVISED
       • CYCLE_SLIP (> 10 in)   ──► HOLD OFF ON PLANTING
```

---

## 🔬 Scientific Rigor & Physics Engine

Holdfast implements real-world ionospheric propagation formulas in [`server/src/tools/driftCalculator.ts`](server/src/tools/driftCalculator.ts):

### 1. Geomagnetic Dipole Latitude ($\Phi$)
Because Earth's magnetic dipole axis is tilted by $\approx 11.5^\circ$ toward North America ($80.5^\circ\text{ N}, 72.5^\circ\text{ W}$), high-latitude agricultural regions experience much higher auroral oval particle precipitation than equatorial regions at the same geographic latitude. Holdfast computes spherical dipole latitude:
$$\sin(\Phi) = \sin(\phi)\sin(\phi_p) + \cos(\phi)\cos(\phi_p)\cos(\lambda - \lambda_p)$$

### 2. Appleton-Hartree Cold Plasma Propagation Delay
The carrier phase and pseudorange delay $\Delta \rho$ depends directly on the Total Electron Content ($\text{TEC}$):
$$\Delta \rho = \frac{40.3 \cdot \text{TEC}}{f^2}$$
- On the GPS L1 frequency ($f_{\text{L1}} = 1575.42\text{ MHz}$), every $10\text{ TECU}$ ($10^{17}\text{ electrons/m}^2$) introduces $\approx 1.62\text{ meters}$ of raw signal delay.

### 3. RTK Differential Cycle Slip Model
Precision tractors use carrier phase differential positioning from a local base station ($B \approx 12\text{ km}$ baseline). When spatial electron density gradients exceed $2\text{ mm/km}$, integer phase ambiguity resolution fails:
$$\text{Gradient}_{\text{iono}} = \left(\frac{\text{TECU}}{10}\right) \cdot 0.85\text{ mm/km}$$
$$\Delta_{\text{diff}} = \frac{\text{Gradient}_{\text{iono}} \cdot B}{1000}$$
- **$\Delta_{\text{diff}} < 0.06\text{ m}$ ($\le 4.0\text{ Kp}$):** Tractor maintains `RTK_FIXED` mode ($\le 1.2\text{ inches}$ residual drift). **Safe to plant.**
- **$0.06\text{ m} \le \Delta_{\text{diff}} < 0.16\text{ m}$ ($5.0\text{--}6.5\text{ Kp}$):** Receiver at risk of dropping to `RTK_FLOAT` mode ($2\text{--}5\text{ inches}$ drift). **Caution advised.**
- **$\Delta_{\text{diff}} \ge 0.16\text{ m}$ ($\ge 7.0\text{ Kp}$):** Complete `CYCLE_SLIP_LOST_LOCK`. Receiver falls back to autonomous uncorrected drift ($10\text{ to }32+\text{ inches}$). **Hold off on planting.**

---

## ✨ Key Capabilities

1. **🎙️ Alexa+ Voice Station:**
   - Real-time speech-to-text with a dynamic **650ms silence auto-commit timer** and immediate tap-to-send.
   - Echo-free speech synthesis with strict audio state tokens to eliminate overlapping voices or infinite loops.
   - Domain-scoped: Responds contextually to planting, crops, solar storms, and GPS drift, while politely declining off-topic trivia.

2. **🛰️ Live Satellite Photographic Map:**
   - Integrated Google Hybrid satellite imagery.
   - Click-to-pin anywhere on Earth with coordinate auto-detection, reverse geocoding, and field registration.

3. **⚡ Space Weather Scenario Simulator:**
   - Instant 1-click toggles to test tractor response under **Live NOAA Feed (Calm)**, **Simulated G2 Moderate Storm ($Kp = 5.5$)**, and **Simulated G4 Severe Solar Storm ($Kp = 7.8$)**.

4. **💾 Amazon DynamoDB Farm Registry:**
   - Register fields with customizable free-text crop names (Corn, Soybeans, Cotton, Wheat, Rice, etc.).
   - Instant one-tap navigation to stored acreage.

5. **🎨 Modern Obsidian-Emerald UI:**
   - High-contrast, glare-resistant agricultural dark theme (`#0B0C0B` carbon obsidian, `#10B981` botanical emerald, and `#F59E0B` harvest amber).
   - Generous 10–15 mouse scroll vertical rhythm with smooth spacing and clear typography for rugged outdoor tractor tablets.

---

## 🔍 How to Verify NOAA SWPC Real-Time Data

Anyone (evaluators, farmers, or hackathon judges) can independently verify that Holdfast's telemetry is genuine, current, and non-fabricated:

### 1. Terminal / cURL Verification
Query NOAA's public JSON API directly:
```bash
curl -s "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json"
```
The last element in the returned array contains the live 3-hour synoptic observation:
```json
[
  ...,
  {"time_tag":"2026-11-13T06:00:00","Kp":1.33,"a_running":5,"station_count":8}
]
```
- `time_tag`: UTC timestamp of the latest 3-hour geomagnetic observation window.
- `station_count`: Number of contributing international magnetometer observatories (e.g., 8 stations).

### 2. Official NOAA Web Dashboard
Compare the reading directly on NOAA's official portal:
- [NOAA Planetary K-Index Dashboard](https://www.swpc.noaa.gov/products/planetary-k-index)
- [NOAA Space Weather Prediction Center](https://www.swpc.noaa.gov/)

---

## 📂 Repository Structure

```
Amazon Hackathon/
├── README.md                     # Comprehensive project documentation
├── LICENSE                       # MIT Open Source License
├── .gitignore                    # Git ignore file (excludes secrets & builds)
│
├── server/                       # Backend & Cloud Infrastructure
│   ├── package.json              # Express, MCP SDK, AWS SDK, Google GenAI
│   ├── tsconfig.json             # TypeScript configuration
│   ├── scripts/
│   │   └── bundleLambda.ts       # Standalone zero-dependency AWS Lambda packager
│   ├── dist/
│   │   └── holdfast-lambda.zip   # Packaged AWS Lambda deployment artifact
│   └── src/
│       ├── index.ts              # Local HTTP development server
│       ├── lambda.ts             # AWS Lambda serverless handler
│       ├── types/index.ts        # Shared TypeScript data contracts
│       ├── tools/
│       │   ├── spaceWeather.ts   # Live NOAA SWPC API client
│       │   └── driftCalculator.ts# Appleton-Hartree physics engine
│       ├── resources/
│       │   └── dynamoFields.ts   # Amazon DynamoDB registry + local fallback
│       ├── agent/
│       │   └── geminiAdvisor.ts  # Google Gemini 2.5 Flash decision advisor
│       └── test-step*.ts         # Unit & integration verification test suites
│
└── client/                       # Frontend Web Application
    ├── package.json              # React 19, Vite, Tailwind CSS v4, Lucide
    ├── vite.config.ts            # Vite build configuration
    ├── index.html                # HTML entry point with modern fonts
    └── src/
        ├── App.tsx               # Main Obsidian-Emerald dashboard
        ├── main.tsx              # React application root
        ├── index.css             # Tailwind v4 theme & typography styling
        ├── services/
        │   ├── speech.ts         # Alexa+ Web Speech recognition & TTS engine
        │   └── audioEffects.ts   # Web Audio API synthesizer for tactile UI audio & chimes
        └── components/
            ├── Navbar.tsx                # Aerospace mission control navigation bar with live UTC clock
            ├── AmbientBackground.tsx     # 60fps dynamic solar wind ionospheric particle canvas
            ├── AlexaVoiceDeck.tsx        # Multi-state voice orb, frequency bars & conversational terminal
            ├── SatelliteFieldMap.tsx     # Photographic satellite map with HUD crosshairs & GPS detector
            ├── DriftSpeedometer.tsx      # SVG radial deviation gauge with inch/mm units
            ├── TelemetryDeck.tsx         # Telemetry deck (Drift, Kp Barometer, TECU, RTK lock)
            ├── StormSimulator.tsx        # Solar storm simulator with live feed & custom Kp slider
            ├── FieldRegistry.tsx         # Amazon DynamoDB field & crop portfolio manager
            ├── PhysicsEngineExplorer.tsx # Cold plasma Appleton-Hartree interactive deep dive
            ├── NoaaTelemetryInspector.tsx# Verifiable raw SWPC JSON terminal & cURL runner
            ├── OpeningSplash.tsx         # Smooth aerospace opening sequence
            └── Footer.tsx                # Hackathon track alignment & open source licensing
```

---

## 🚀 Quickstart & Local Setup

### Prerequisites
- [Node.js](https://nodejs.org/) v18.0.0 or higher
- `npm` v9.0.0 or higher
- *(Optional)* Google Gemini API Key (Get a free key from [Google AI Studio](https://aistudio.google.com/))
- *(Optional)* AWS Credentials (if using live DynamoDB rather than local fallback)

### 1. Clone the Repository
```bash
git clone https://github.com/<your-username>/holdfast-alexa-decision-agent.git
cd holdfast-alexa-decision-agent
```

### 2. Configure Environment Variables
Create a `.env` file in the `server/` directory:
```bash
cd server
cp .env.example .env   # Or create server/.env manually
```
Add your keys (fallback values will activate automatically if omitted):
```env
PORT=3000
GEMINI_API_KEY=your_gemini_api_key_here
AWS_REGION=us-east-1
DYNAMODB_TABLE_NAME=HoldfastFarmFields
```

### 3. Install & Build Backend
```bash
cd server
npm install
npm run build
npm start
```
*The backend starts at `http://localhost:3000`.*

### 4. Install & Launch Frontend
In a new terminal window:
```bash
cd client
npm install
npm run dev
```
*Open your browser at `http://localhost:5173`.*

---

## 🧪 Running Test Suites

The backend includes test scripts verifying every component:

```bash
cd server

# Step 1: Verify NOAA SWPC live API & Kp parsing
npm run test:step1

# Step 2: Verify Appleton-Hartree physics & RTK cycle-slip math
npm run test:step2

# Step 4: Verify Google Gemini 2.5 Flash decision advisor
npm run test:step4
```

---

## ☁️ AWS Cloud Deployment

Holdfast is designed for serverless execution on **AWS Lambda** behind **Amazon API Gateway**:

1. **Bundle the Lambda Artifact:**
   ```bash
   cd server
   npm run bundle:lambda
   ```
   This generates a zero-dependency deployment archive at `server/dist/holdfast-lambda.zip` (`~0.17 MB`).

2. **Deploy to AWS Lambda:**
   - **Runtime:** Node.js 20.x or 22.x
   - **Handler:** `lambda.handler`
   - **Architecture:** x86_64 or arm64
   - **Memory:** 256 MB
   - **Timeout:** 10 seconds

3. **Configure DynamoDB Table:**
   - **Table Name:** `HoldfastFarmFields`
   - **Partition Key:** `fieldId` (String)

---

## 🏆 Hackathon Track Alignment

| Track / Challenge | How Holdfast Qualifies |
| :--- | :--- |
| **Amazon Alexa+ Track** | Full duplex, natural voice interaction designed for Alexa+ farm cab devices. Zero-delay speech engine with context-aware, agricultural decision synthesis. |
| **AWS Builder Challenge** | 100% serverless cloud architecture using **AWS Lambda**, **Amazon API Gateway**, and **Amazon DynamoDB** within the AWS Free Tier. |
| **Open Source Challenge** | Openly licensed under the **MIT License**, implementing standard **Model Context Protocol (MCP)** tools and verifiable public data endpoints. |

---

## 📄 License

This project is licensed under the [MIT License](LICENSE) — see the LICENSE file for details.  
Built with pride for the **Amazon Hackathon 2026**.
