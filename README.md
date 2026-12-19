# Local LLM Inference Gateway

A lightweight **LLM inference gateway** built with **Node.js, Express, and Ollama**. This project provides an API gateway between clients and a locally running LLM, with streaming responses, rate limiting, request cancellation, and real-time performance monitoring.

The project explores backend engineering and systems concepts involved in serving local LLMs, including observability, concurrency, latency measurement, and containerization.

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

    C --> G[Prometheus Metrics]
    G --> H[GET /metrics]
    H --> I[Prometheus]
    I --> J[Grafana Dashboard]

    A -.->|Client Disconnect| B
    B -.->|Abort Request| E
```

## Features

- **Local LLM inference:** Uses Ollama to run Llama 3.2 locally.
- **Streaming responses:** Forwards generated text incrementally instead of waiting for the complete response.
- **Rate limiting:** Implements an in-memory token-bucket algorithm to control incoming requests.
- **Request cancellation:** Uses `AbortController` to cancel ongoing Ollama requests when clients disconnect.
- **Prometheus integration:** Exposes application metrics through a dedicated `/metrics` endpoint.
- **Grafana dashboards:** Visualizes request rate, latency, TTFT, generation throughput, active requests, and cancellations.
- **Request monitoring:** Tracks total, successful, failed, and cancelled requests.
- **Time to First Token (TTFT):** Measures the time until the first generated text reaches the gateway.
- **Token throughput:** Tracks generated tokens and generation duration using Ollama's response statistics.
- **Latency histograms:** Records request duration and TTFT distributions.
- **Rolling metrics window:** Retains the most recent 1,000 observations for application-level request and generation duration calculations.
- **Docker support:** Runs the gateway in a container and uses Docker Compose for the monitoring stack.
- **Load testing:** Uses k6 to test gateway behaviour under concurrent requests.

## Tech Stack

| Technology | Purpose |
|---|---|
| Node.js | Runtime environment |
| Express.js | HTTP server and API gateway |
| JavaScript (ES Modules) | Application development |
| Ollama | Local LLM inference |
| Llama 3.2 | Language model |
| prom-client | Prometheus instrumentation |
| Prometheus | Metrics collection |
| Grafana | Monitoring and visualization |
| Docker | Containerization |
| Docker Compose | Monitoring stack management |
| k6 | Load testing |
| REST APIs | Client-gateway communication |

## Prerequisites

Install the following before running the project:

1. [Node.js](https://nodejs.org/)
2. [Ollama](https://ollama.com/)
3. [Docker Desktop](https://www.docker.com/products/docker-desktop/)
4. [Git](https://git-scm.com/)
5. [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/)

Download the model:

```bash
ollama pull llama3.2
```

Make sure Ollama is running locally.

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/somilshrivastava7/llm-inference-gateway.git
```

Navigate to the project:

```bash
cd llm-inference-gateway
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the gateway

```bash
npm run dev
```

The gateway runs at:

```text
http://localhost:3000
```

Ollama's default API endpoint:

```text
http://localhost:11434
```

## Running with Docker

The gateway can also run inside a Docker container.

Build the image:

```bash
docker build -t llm-inference-gateway:v2 .
```

Start the gateway:

```bash
docker run -d \
  --name llm-gateway \
  -p 3000:3000 \
  -e OLLAMA_URL=http://host.docker.internal:11434 \
  llm-inference-gateway:v2
```

`host.docker.internal` allows the gateway container to communicate with Ollama running on the host machine.

View gateway logs:

```bash
docker logs -f llm-gateway
```

## Monitoring Setup

The project uses Prometheus and Grafana for monitoring.

### Start the monitoring stack

From the project directory:

```bash
docker compose up -d
```

The monitoring services are available at:

| Service | URL |
|---|---|
| Prometheus | http://localhost:9090 |
| Grafana | http://localhost:3001 |
| Gateway metrics | http://localhost:3000/metrics |

Grafana's initial login is `admin` / `admin` unless the credentials have been changed.

Prometheus scrapes gateway metrics every 5 seconds using the configured scrape target:

```yaml
global:
  scrape_interval: 5s

scrape_configs:
  - job_name: "llm-gateway"
    metrics_path: "/metrics"
    static_configs:
      - targets: ["host.docker.internal:3000"]
```

### Grafana Dashboard

The Grafana dashboard provides visibility into the gateway's performance and behaviour.

![LLM Inference Gateway Grafana Dashboard](docs/grafana-dashboard.png)

The dashboard includes:

| Panel | Metric |
|---|---|
| HTTP Request Rate | Incoming requests per second |
| P95 Latency | 95th percentile request duration |
| P95 TTFT | 95th percentile time to first token |
| LLM Generation Throughput | Generated tokens per second |
| Active Requests | Currently active HTTP requests |
| Successful Requests | Successful HTTP requests per second |
| Failed Requests | Failed HTTP requests per second |
| Cancelled Requests | Total cancelled HTTP requests |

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

Example using curl:

```bash
curl -N -X POST http://localhost:3000/chat \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Explain how an operating system manages memory."}'
```

### 2. Metrics

**Endpoint:** `GET /metrics`

Returns metrics in Prometheus exposition format.

The endpoint exposes metrics such as:

| Metric | Description |
|---|---|
| `http_requests_total` | Total HTTP requests |
| `http_requests_successful_total` | Successful HTTP requests |
| `http_requests_failed_total` | Failed HTTP requests |
| `http_requests_cancelled_total` | Cancelled HTTP requests |
| `http_active_requests` | Currently active HTTP requests |
| `http_request_duration_seconds` | HTTP request duration histogram |
| `llm_time_to_first_token_seconds` | TTFT histogram |
| `llm_generated_tokens_total` | Total generated tokens |
| `llm_generation_duration_seconds_total` | Total generation duration |

## Rate Limiting

The gateway uses a token-bucket rate limiter.

Current configuration:

```js
const CAPACITY = 5;
const REFILL_RATE = 1 / 10;
```

| Parameter | Value |
|---|---:|
| Bucket capacity | 5 tokens |
| Refill rate | 0.1 tokens/second |
| Refill interval | 1 token every 10 seconds |
| Rate-limit response | HTTP 429 |

The implementation uses an in-memory store and maintains separate rate-limit state per client IP within the running Node.js process.

## Performance Monitoring

The gateway uses Prometheus histograms and counters to measure its performance.

### Request Latency

Tracks the complete HTTP request duration, including the time taken to receive the response.

Histogram buckets are configured to cover both short requests and longer LLM inference requests.

### Time to First Token (TTFT)

Measures the time between receiving a request and receiving the first generated text from Ollama.

### Generation Throughput

Uses Ollama's generation statistics:

- `eval_count`: Number of generated tokens.
- `eval_duration`: Time spent generating tokens, reported in nanoseconds.

Generation throughput is calculated as:

```text
Tokens per second = eval_count / (eval_duration / 1e9)
```

### Latency Percentiles

| Metric | Description |
|---|---|
| p50 | Median request latency |
| p95 | Latency at or below which 95% of observations fall |
| p99 | Latency at or below which 99% of observations fall |

Prometheus histograms are used to estimate latency percentiles over time.

## Load Testing

The gateway was tested using k6 with different concurrency levels.

### Test Configuration

- 10, 20, and 30 virtual users in separate burst tests.
- One request per virtual user.
- 30 iterations for the 30-user tests.
- Fixed prompt across tests.
- Default Ollama generation settings (no explicit output-token cap).

### Results: 30 Virtual Users

Three repeated runs:

| Metric | Run 1 | Run 2 | Run 3 |
|---|---:|---:|---:|
| Average latency | 17.01s | 12.66s | 13.76s |
| p95 latency | 26.52s | 22.08s | 23.21s |
| Throughput | 1.08 req/s | 1.30 req/s | 1.23 req/s |
| Success rate | 100% | 100% | 100% |

Average across the three runs:

- Average latency: approximately 14.48 seconds.
- Average of run-level p95 values: approximately 23.94 seconds.
- Throughput: approximately 1.20 requests/second.
- Success rate: 100% across 90 requests.

**Note:** These were short burst tests, not sustained load tests. Results depend on hardware, model state, prompt length, and inference conditions. The average of run-level p95 values is not the same as a pooled p95 across all requests.

## Current Limitations

- Metrics and rate-limit state are stored in memory.
- Application-level rolling metrics reset when the server restarts.
- The rolling window is limited to the latest 1,000 observations.
- The project currently targets local inference through Ollama.
- No distributed rate limiting or authentication is implemented.
- The current load tests do not establish sustained production capacity.
- The gateway currently uses a single configured model.

## Future Improvements

Potential improvements for future versions:

- Redis-based distributed rate limiting.
- API key authentication.
- Multiple model/provider routing.
- Request queueing and concurrency control.
- Advanced inference performance optimization.
- Sustained load and stress testing.
- Improved deployment and orchestration.

## Learning Objectives

This project explores practical backend and systems concepts:

- HTTP request/response lifecycle.
- Streaming and asynchronous data processing.
- Middleware architecture.
- Token-bucket rate limiting.
- Request cancellation and resource management.
- Prometheus instrumentation.
- Grafana observability.
- Docker and containerized deployment.
- Latency and throughput measurement.
- Load testing and performance analysis.
- Local LLM inference serving.

---

**Version:** V2.0.0 (Release pending)  
**Status:** Final testing and documentation