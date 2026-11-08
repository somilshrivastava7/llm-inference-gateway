# Local LLM Inference Gateway

A lightweight LLM inference gateway built with **Node.js, Express, and Ollama**. This project provides a gateway between clients and a locally running LLM, with streaming responses, rate limiting, and basic performance monitoring.

## Architecture

```mermaid
flowchart TD
    A[Client / Postman] --> B[Express Gateway]
    B --> C[Metrics Middleware]
    C --> D[Token Bucket Rate Limiter]
    D --> E[Ollama API]
    E --> F[Llama 3.2]
    F --> E
    E -->|Streaming Response| B
    B -->|Generated Text| A
    C --> G[Metrics Collector]
    G --> H[GET /metrics]
```

## Features

- **Local LLM inference:** Uses Ollama to run Llama 3.2 locally.
- **Streaming responses:** Forwards generated text incrementally instead of waiting for the complete response.
- **Rate limiting:** Implements an in-memory token-bucket algorithm to control incoming requests.
- **Request monitoring:** Tracks total, successful, and failed requests.
- **Time to First Token (TTFT):** Measures the time until the first generated text reaches the gateway.
- **Tokens per second (TPS):** Calculates aggregate generation throughput using Ollama's generation statistics.
- **Latency percentiles:** Calculates p50, p95, and p99 request latency.
- **Rolling metrics window:** Retains the most recent 1,000 observations for request and generation durations.

## Tech Stack

- Node.js
- Express.js
- JavaScript (ES Modules)
- Ollama
- Llama 3.2
- REST APIs

## Prerequisites

Install the following before running the project:

1. [Node.js](https://nodejs.org/)
2. [Ollama](https://ollama.com/)
3. Git

Download the model:

```bash
ollama pull llama3.2
```

Make sure Ollama is running locally.

## Getting Started

Clone the repository:

```bash
git clone https://github.com/somilshrivastava7/llm-inference-gateway.git
```

Navigate to the project:

```bash
cd llm-inference-gateway
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

The gateway runs on:

```text
http://localhost:3000
```

Ollama's default API endpoint:

```text
http://localhost:11434
```

## API Endpoints

### 1. Chat

**Endpoint:** `POST /chat`

Accepts a prompt and forwards it to the locally running Ollama model. Generated text is streamed back to the client.

Example request:

```json
{
  "prompt": "Explain how an operating system manages memory."
}
```

### 2. Metrics

**Endpoint:** `GET /metrics`

Returns the gateway's collected performance metrics, including:

- Total requests
- Successful requests
- Failed requests
- Cumulative request duration
- Average TTFT
- Aggregate TPS
- p50, p95, and p99 request latency

## Rate Limiting

The gateway uses a token-bucket rate limiter.

Current configuration:

| Parameter | Value |
|---|---:|
| Bucket capacity | 5 tokens |
| Refill rate | 1 token |
| Refill interval | 10 seconds |
| Rate-limit response | HTTP 429 |

The current implementation uses an in-memory store and maintains separate rate-limit state per client IP within the running Node.js process.

## Performance Metrics

| Metric | Description |
|---|---|
| TTFT | Time until the first generated text arrives |
| TPS | Aggregate generated tokens per second |
| p50 | Median request latency |
| p95 | Latency at or below which 95% of observations fall |
| p99 | Latency at or below which 99% of observations fall |

Request latency and generation duration are tracked separately.

The rolling window retains up to 1,000 observations for each duration array.

## Current Limitations

- Metrics and rate-limit state are stored in memory.
- Metrics reset when the server restarts.
- The rolling window is limited to the latest 1,000 observations.
- The project currently targets local inference through Ollama.
- No distributed rate limiting or authentication is implemented.

## Future Improvements

Planned improvements for the next version:

- Prometheus metrics exposition
- Grafana dashboards
- Docker-based deployment
- Load testing and performance benchmarking
- Further inference performance optimization

## Learning Objectives

This project was built to explore practical backend and systems concepts:

- HTTP request/response lifecycle
- Streaming and asynchronous data processing
- Middleware architecture
- Token-bucket rate limiting
- Performance measurement and observability
- LLM inference serving

---

**Version:** V1.0.0  
**Status:** Initial release