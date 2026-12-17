# 🌾 Holdfast — The Planting-Day Decision Agent for Alexa+

> **Precision Agriculture Space Weather & GPS Scintillation Advisor**  
> An open-source, serverless decision agent built for **Alexa+**, **AWS Serverless**, and the **Model Context Protocol (MCP)** to protect precision planting rigs from solar storms and ionospheric GPS auto-steer drift — secured with **DynamoDB Farmer Authentication** and **2-Layer Real Email Verification**.

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20%2B%20%7C%2024.x-green.svg)](https://nodejs.org/)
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
4. [Farmer Authentication & 2-Layer Email Verification](#-farmer-authentication--2-layer-email-verification)
5. [Scientific Rigor & Physics Engine](#-scientific-rigor--physics-engine)
6. [Key Capabilities](#-key-capabilities)
7. [How to Verify NOAA SWPC Real-Time Data](#-how-to-verify-noaa-swpc-real-time-data)
8. [Repository Structure](#-repository-structure)
9. [Quickstart & Local Setup](#-quickstart--local-setup)
10. [Running Test Suites](#-running-test-suites)
11. [AWS Cloud Deployment](#-aws-cloud-deployment)
12. [Hackathon Track Alignment](#-hackathon-track-alignment)
13. [License](#-license)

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

Farmers sign in with a verified email account and speak naturally to Alexa from their kitchen or tractor cab:
> *"Alexa, can I plant the North Field today?"*  
> *"What is the solar Kp index right now?"*  
> *"How accurate will my tractor auto-steer be this afternoon?"*

Holdfast autonomously:
1. **Authenticates Verified Farmers:** Confirms operator identity with **AWS DynamoDB** (`HoldfastFarmers`), salted `scrypt` password hashing, and **2-Layer Real Email Verification** (DNS MX + 6-digit SMTP OTP + IMAP bounce detection).
2. **Retrieves Farm Acreage & Crop:** Looks up field coordinates and crop parameters from **Amazon DynamoDB** (`HoldfastFields`).
3. **Ingests Live Space Weather:** Queries the **NOAA Space Weather Prediction Center (SWPC)** for live planetary magnetometer observations ($Kp$ index, NOAA $G0\text{--}G5$ scale).
4. **Executes Appleton-Hartree Plasma Physics:** Calculates geomagnetic dipole coordinates ($\Phi$), models local Total Electron Content ($\text{TECU}$), computes electromagnetic carrier phase delay, and detects RTK cycle-slip probability over a standard $12\text{ km}$ differential baseline.
5. **Synthesizes Spoken Advice via Google Gemini 2.5 Flash:** Provides actionable, grounded guidance in milliseconds:
   > *"Safe to plant. Ionospheric TEC is quiet (15.4 TECU, Geomag Lat: 12.8°). Tractor RTK auto-steer is FIXED with only 1.2 inches of residual drift."*

---

## 🏗️ System Architecture

```
                      ┌────────────────────────────────────────┐
                      │    Farmer Browser / Alexa+ Device      │
                      │  • FarmerAuthModal (2-Step Email OTP)  │
                      │  • Zero-Delay Web Speech Recognition   │
                      │  • Full-Duplex Echo Prevention         │
                      └──────────────────┬─────────────────────┘
                                         │ HTTPS JSON (/api or AWS Gateway)
                                         ▼
                 ┌──────────────────────────────────────────────────┐
                 │       Serverless Engine (AWS Lambda / Node)      │
                 │       Zero-Native-Dependency esbuild Bundle      │
                 └──────┬────────────────┬─────────────────┬────────┘
                        │                │                 │
       ┌────────────────┘                ▼                 └──────────────────┐
       ▼                       ┌───────────────────┐                            ▼
┌──────────────┐               │  Amazon DynamoDB  │                   ┌────────────────┐
│  NOAA SWPC   │               │ • HoldfastFields  │                   │ Google Gemini  │
│ Live Planetary               │ • HoldfastFarmers │                   │ 2.5 Flash      │
│ Magnetometer │               │   (Users & OTPs)  │                   │ Advisor Agent  │
│ JSON Feed    │               └─────────┬─────────┘                   └────────────────┘
└──────┬───────┘                         │
       │ Kp, time_tag                    │ Layer 1 + Layer 2 Email Verification
       ▼                                 ▼
┌────────────────────────────┐ ┌───────────────────────────────────────┐
│ Appleton-Hartree Physics   │ │ • node:dns/promises (Live MX Check)   │
│ • Dipole Geomag Lat (Φ)    │ │ • nodemailer (SMTP 465 OTP Delivery)  │
│ • TECU & Phase Delay (Δρ)  │ │ • node:tls (IMAP 993 Bounce Catch)    │
│ • RTK Cycle-Slip Detector  │ │ • node:crypto (scrypt-64 + HS256 JWT) │
└────────────────────────────┘ └───────────────────────────────────────┘
```

---

## 🔐 Farmer Authentication & 2-Layer Email Verification

Holdfast provides a production-ready **Farmer Registration, Login, and Session Verification** system with **zero native C++ dependencies** (`node:crypto`, `node:dns/promises`, `node:tls`), guaranteeing seamless cross-platform deployment to **AWS Lambda (`nodejs24.x`)**.

### End-to-End Registration & Login Workflow

```
[1. Registration Request] (POST /auth/request-otp)
   Farmer enters: Username + Email + Password (≥ 6 chars)
         │
         ▼ Layer 1 Check (emailVerifier.ts)
   • Strict RFC Email Regex
   • Blocks 15+ disposable burner domains (mailinator, yopmail, tempmail, etc.)
   • Live DNS MX Lookup (dns.resolveMx with 4s timeout) ──► Rejects fake domains/typos
         │
         ▼ Duplicate Check (dynamoFarmers.ts)
   • O(1) DynamoDB GetCommand on `HoldfastFarmers` (Partition Key: `email`)
         │
         ▼ Layer 2A Delivery (nodemailer + SMTP 465)
   • Generates cryptographically random 6-digit OTP (`crypto.randomInt`)
   • Stores HMAC-SHA256 OTP hash (`otp#<email>`, 10-min expiry, max 5 attempts) in DynamoDB
   • Emails OTP tagged with unique `Message-ID: <holdfast-<uuid>@holdfast.ag>`
         │
         ▼ Layer 2B Automatic Bounce Guard (POST /auth/check-bounce)
   • Modal displays "Verifying mailbox delivery..." and polls at 2.2s & 4.4s (+4s safety net)
   • Backend opens read-only TLS IMAP (`EXAMINE INBOX` on `imap.gmail.com:993`)
   • Detects `mailer-daemon` bounces (`550 5.1.1 Address not found` / `does not exist`)
   • If bounced ──► deletes pending OTP & blocks fake inbox immediately!
         │
         ▼
[2. OTP Confirmation] (POST /auth/verify-signup)
   • Farmer enters 6-digit code from their real inbox
   • Backend verifies via constant-time `crypto.timingSafeEqual()`, deletes OTP record
   • Hashes password with 16-byte random salt + 64-byte `scryptSync` (`salt:hash`)
   • Saves `{ email, username, passwordHash, emailVerified: true, createdAt }` to DynamoDB
   • Returns signed 7-day HS256 JWT session token
         │
         ▼
[3. Returning Farmer Login & Session Check] (POST /auth/login & GET /auth/me)
   • Login runs Layer 1 MX check + `GetCommand` lookup + `timingSafeEqual` password check
   • Browser caches token in `localStorage` and validates on reload via `GET /auth/me`
```

### Authentication Tools & Cryptography Stack

| Layer / Responsibility | Tool / Module Used | How It Works |
| :--- | :--- | :--- |
| **Password Hashing** | `node:crypto` (`randomBytes`, `scryptSync`, `timingSafeEqual`) | Per-user 16-byte random salt + memory-hard 64-byte `scrypt` key prevents rainbow-table and GPU cracking, compared in constant time. |
| **Stateless Sessions** | `node:crypto` (`createHmac('sha256')`, `base64url`) | Signs 7-day HS256 JSON Web Tokens verified statelessly in microseconds on AWS Lambda without session-store overhead. |
| **Layer 1 Email Check** | `node:dns/promises` (`resolveMx`) | Verifies active Mail Exchange (MX) records in real time (4s timeout) and blocks disposable email domains. |
| **Layer 2A OTP Email** | `nodemailer` (SMTP SSL port `465`) | Sends HTML + plain-text 6-digit OTP verification codes via Gmail App Password or AWS SES SMTP with correlated `Message-ID`. |
| **Layer 2B Bounce Catch** | `node:tls` (Read-only IMAP port `993`) | Inspects recent `mailer-daemon` Delivery Status Notifications (`EXAMINE INBOX`) to catch non-existent `@gmail.com` / external mailboxes. |
| **Cloud User Store** | `@aws-sdk/lib-dynamodb` (`GetCommand`, `PutCommand`, `DeleteCommand`) | Persists verified farmer profiles and pending OTP records in Amazon DynamoDB **`HoldfastFarmers`** (with local in-memory offline fallback). |
| **Frontend Auth UI** | `authService.ts` + `FarmerAuthModal.tsx` | Multi-endpoint fallback (`/api` $\rightarrow$ AWS Lambda $\rightarrow$ `localhost:3000`), 2-step OTP modal, live field validation, and session inspector. |

### Auth API Endpoints

| Route (`REST`) | Smart Root `POST /` Action | Purpose |
| :--- | :--- | :--- |
| `POST /auth/request-otp` | `action: "auth-request-otp"` | Runs Layer 1 DNS MX check, checks duplicates, saves hashed OTP, emails 6-digit code. |
| `POST /auth/check-bounce` | `action: "auth-check-bounce"` | Queries TLS IMAP for `mailer-daemon` bounces; cleans up OTP & returns bounce error if fake. |
| `POST /auth/verify-signup` *(or `/auth/signup`)* | `action: "auth-verify-signup"` *(or `"auth-signup"`)* | Verifies 6-digit OTP, creates `scrypt`-hashed farmer in `HoldfastFarmers`, returns JWT. |
| `POST /auth/login` | `action: "auth-login"` | Validates email + password against `HoldfastFarmers` and returns a 7-day JWT. |
| `GET /auth/me` | *(Bearer Header)* | Verifies `Authorization: Bearer <token>` signature & expiration and returns `{ farmer }`. |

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

1. **🔐 Verified Farmer Portal & Two-Layer Email Auth:**
   - Dedicated login/registration modal (`FarmerAuthModal`) with live client/server validation, password visibility toggle, session inspector (`/auth/me`), and operator badge.
   - Prevents fake or disposable emails via live DNS MX checks, 6-digit email OTP verification, and automatic Gmail IMAP bounce detection.

2. **🎙️ Alexa+ Voice Station:**
   - Real-time speech-to-text with a dynamic **650ms silence auto-commit timer** and immediate tap-to-send.
   - Echo-free speech synthesis with strict audio state tokens to eliminate overlapping voices or infinite loops.
   - Domain-scoped: Responds contextually to planting, crops, solar storms, and GPS drift, while politely declining off-topic trivia.

3. **🛰️ Live Satellite Photographic Map:**
   - Integrated Google Hybrid satellite imagery.
   - Click-to-pin anywhere on Earth with coordinate auto-detection, reverse geocoding, and field registration.

4. **⚡ Space Weather Scenario Simulator:**
   - Instant 1-click toggles to test tractor response under **Live NOAA Feed (Calm)**, **Simulated G2 Moderate Storm ($Kp = 5.5$)**, and **Simulated G4 Severe Solar Storm ($Kp = 7.8$)**, plus custom $Kp$ slider.

5. **💾 Amazon DynamoDB Farm Registry:**
   - Register fields with customizable free-text crop names (Corn, Soybeans, Cotton, Wheat, Rice, etc.) persisted in `HoldfastFields`.
   - Instant one-tap navigation to stored acreage.

6. **🎨 Modern Obsidian-Emerald UI:**
   - High-contrast, glare-resistant agricultural dark theme (`#060708` carbon obsidian, `#10B981` botanical emerald, and `#F59E0B` harvest amber).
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
├── README.md                     # Comprehensive project & auth documentation
├── LICENSE                       # MIT Open Source License
├── .gitignore                    # Git ignore file (excludes secrets & builds)
│
├── server/                       # Backend & Cloud Infrastructure
│   ├── package.json              # MCP SDK, AWS DynamoDB SDK, Google GenAI, Nodemailer
│   ├── tsconfig.json             # TypeScript configuration (NodeNext strict)
│   ├── .env.example              # Environment template (AWS, Gemini, JWT, SMTP)
│   ├── scripts/
│   │   └── bundleLambda.ts       # Standalone esbuild AWS Lambda packager
│   ├── dist/
│   │   └── holdfast-lambda.zip   # Packaged AWS Lambda deployment artifact (~0.24 MB)
│   └── src/
│       ├── index.ts              # Local HTTP & MCP SSE server + auth routes
│       ├── lambda.ts             # AWS Lambda serverless handler + auth routes
│       ├── types/index.ts        # Shared TypeScript data contracts
│       ├── auth/
│       │   ├── cryptoUtils.ts    # Scrypt password hashing, OTP HMAC & HS256 JWT
│       │   └── emailVerifier.ts  # Layer 1 DNS MX check + Layer 2 SMTP OTP & IMAP bounce detection
│       ├── tools/
│       │   ├── spaceWeather.ts   # Live NOAA SWPC API client
│       │   └── driftCalculator.ts# Appleton-Hartree physics engine
│       ├── resources/
│       │   ├── dynamoFields.ts   # Amazon DynamoDB field registry (HoldfastFields) + fallback
│       │   └── dynamoFarmers.ts  # Amazon DynamoDB farmer/OTP store (HoldfastFarmers) + fallback
│       ├── agent/
│       │   └── geminiAdvisor.ts  # Google Gemini 2.5 Flash decision advisor
│       └── test-step*.ts         # Unit & integration verification test suites
│
└── client/                       # Frontend Web Application
    ├── package.json              # React 19, Vite, Tailwind CSS v4, Lucide, Leaflet
    ├── vite.config.ts            # Vite dev server + /api proxy to AWS Lambda
    ├── index.html                # HTML entry point with modern fonts
    └── src/
        ├── App.tsx               # Main Obsidian-Emerald dashboard & auth orchestration
        ├── config.ts             # API endpoint configuration & preset farms
        ├── main.tsx              # React application root
        ├── index.css             # Tailwind v4 theme & typography styling
        ├── services/
        │   ├── authService.ts    # Auth API client, bounce polling, validation & JWT storage
        │   ├── speech.ts         # Alexa+ Web Speech recognition & TTS engine
        │   └── audioEffects.ts   # Web Audio API synthesizer for tactile UI audio & chimes
        └── components/
            ├── Navbar.tsx                # Mission control navbar with operator login/profile pill & UTC clock
            ├── FarmerAuthModal.tsx       # 2-Step Email OTP Registration, Login & Session Inspector modal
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
- [Node.js](https://nodejs.org/) v20.0.0 or higher (recommended: Node.js 24 LTS)
- `npm` v9.0.0 or higher
- **Gmail Account + 16-char Google App Password** *(for Layer 2 real Email OTP & IMAP bounce detection)*
- *(Optional)* Google Gemini API Key (Get a free key from [Google AI Studio](https://aistudio.google.com/))
- *(Optional)* AWS Credentials (if connecting locally to live DynamoDB tables)

### 1. Clone the Repository
```bash
git clone https://github.com/Somesh31is1/HoldFast_Decision_Agent.git
cd HoldFast_Decision_Agent
```

### 2. Configure Environment Variables
Create a `.env` file in the `server/` directory from `.env.example`:
```bash
cd server
cp .env.example .env   # Or create server/.env manually
```
Configure your keys inside `server/.env`:
```env
PORT=3000
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_aws_access_key_here
AWS_SECRET_ACCESS_KEY=your_aws_secret_key_here
GEMINI_API_KEY=your_gemini_api_key_here

# Generate JWT_SECRET via: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=your_random_64_char_hex_secret

# Layer 2 Real Email OTP & IMAP Bounce Detection (Gmail App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=your_gmail@gmail.com
SMTP_PASS=your_16_char_google_app_password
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

The backend includes verification scripts for each layer:

```bash
cd server

# Step 1: Verify NOAA SWPC live API & Kp parsing
npm run test:step1

# Step 2: Verify Appleton-Hartree physics & RTK cycle-slip math
npm run test:step2

# Step 3: Verify MCP Server & Streamable HTTP routes
npm run test:step3

# Step 4: Verify Google Gemini 2.5 Flash decision advisor
npm run test:step4
```

---

## ☁️ AWS Cloud Deployment

Holdfast is designed for serverless execution on **AWS Lambda** behind **Amazon API Gateway**:

1. **Bundle the Lambda Artifact:**
   ```bash
   cd server
   npm run bundle
   ```
   This bundles `src/lambda.ts` (including `nodemailer` and pure-Node auth/physics modules) into `server/dist/holdfast-lambda.zip` (`~0.24 MB`).

2. **Deploy to AWS Lambda (`holdfast-mcp`):**
   - **Runtime:** `Node.js 24.x` (`nodejs24.x`)
   - **Handler:** `index.handler`
   - **Architecture:** `x86_64` or `arm64`
   - **Memory:** `256 MB`
   - **Timeout:** `10 seconds` *(gives headroom for live NOAA API, Gemini AI, SMTP 465 OTP send, and IMAP 993 bounce checks)*
   - **Lambda Environment Variables:** Set `GEMINI_API_KEY`, `JWT_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, and `SMTP_PASS`. *(Do not set `AWS_REGION` or IAM keys in Lambda — Lambda injects its Execution Role automatically.)*

3. **Configure Amazon DynamoDB Tables (`us-east-1`):**
   - **Table 1 — Farm Fields (`HoldfastFields`):**
     - Partition Key: `fieldID` (`String`)
   - **Table 2 — Farmers & Email OTPs (`HoldfastFarmers`):**
     - Partition Key: `email` (`String`, lowercase normalized)
   - Attach `AmazonDynamoDBFullAccess` (or scoped Get/Put/Delete/Scan permissions for both tables) to your Lambda Execution Role.

---

## 🏆 Hackathon Track Alignment

| Track / Challenge | How Holdfast Qualifies |
| :--- | :--- |
| **Amazon Alexa+ Track** | Full duplex, natural voice interaction designed for Alexa+ farm cab devices. Zero-delay speech engine with context-aware, agricultural decision synthesis. |
| **AWS Builder Challenge** | 100% serverless cloud architecture using **AWS Lambda** (`nodejs24.x`), **Amazon API Gateway**, and **Amazon DynamoDB** (`HoldfastFields` & `HoldfastFarmers`) within the AWS Free Tier. |
| **Open Source Challenge** | Openly licensed under the **MIT License**, implementing standard **Model Context Protocol (MCP)** tools, zero-dependency cryptography, and verifiable public data endpoints. |

---

## 📄 License

This project is licensed under the [MIT License](LICENSE) — see the LICENSE file for details.  
Built with pride for the **Amazon Hackathon 2026**.
