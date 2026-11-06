# 🌾 Holdfast — The Planting-Day Decision Agent for Alexa+

> An open-source, serverless Model Context Protocol (MCP) decision agent that protects precision agriculture from solar storm GPS degradation.

---

## 🌟 The Problem
Modern precision agriculture relies on GPS-guided tractors to plant crops in millimeter-accurate rows. When solar storms erupt from the Sun, space weather creates ionospheric disturbances that degrade GPS signals by inches to feet. Planting with degraded GPS causes overlaps, skips, seed waste, and thousands of dollars in lost yields.

## 🚀 The Solution
**Holdfast** is an Alexa+ decision agent built over **Streamable HTTP MCP**. Farmers can speak naturally:
> *"Alexa, can I plant the North field today?"*

Holdfast autonomously:
1. Queries **Amazon DynamoDB** to look up the field's GPS coordinates.
2. Fetches real-time space weather data from **NOAA SWPC** (Planetary K-index).
3. Calculates localized GPS ionospheric drift.
4. Uses **Google Gemini 2.0** to provide an actionable, spoken decision:
   > *"Hold off on planting. Severe solar activity will cause your GPS to drift by 25 inches at the North Field. Conditions improve tomorrow at 6:00 AM."*

---

## 🏗️ Architecture
- **Language:** TypeScript
- **Protocol:** Model Context Protocol (MCP) over Streamable HTTP
- **Cloud Infrastructure:** AWS Lambda + API Gateway (Serverless)
- **Database:** Amazon DynamoDB (AWS Free Tier)
- **AI Engine:** Google Gemini 2.0 (Agentic Tool Calling)
- **Live Data:** NOAA Space Weather Prediction Center (SWPC)
- **Voice Interface:** Alexa+ simulation React web client (Web Speech API)

---

## 📄 License
This project is licensed under the [MIT License](LICENSE).

