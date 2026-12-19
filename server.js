
import express from "express";
import client from "prom-client";
import { rateLimiter } from "./rateLimiter.js";
import {
    metricsFunc,
    metrics,
    addToRollingWindow,
    ttftHistogram,
    generatedTokensCounter,
    generationDurationCounter,
    generationTimes
} from "./metrics.js";

const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";

const app = express();
const PORT = 3000;

app.use(express.json());

// ? Metrics ---
app.use(metricsFunc);

// ? RATE LIMITER ---
app.use("/chat", rateLimiter); //?----------


//* DISPLAYING THE METRICS
// app.get("/metrics", async (req, res) => {

//     const GETmetricData = {
//         totalRequest: metrics.totalRequest,
//         totalSuccessfulRequests: metrics.totalSuccessfulRequests,
//         totalFailedRequests: metrics.totalFailedRequests,
//         totalRequestDuration: metrics.totalRequestDuration,

//         averageTTFT: metrics.ttftCount > 0
//             ? metrics.totalTTFT / metrics.ttftCount
//             : 0,

//         averageTPS: metrics.totalGenerationDuration > 0
//             ? (metrics.totalGeneratedTokens * 1e9) /
//             metrics.totalGenerationDuration
//             : 0,

//         p50: calculatePercentile(requestDurationArray, 50),
//         p95: calculatePercentile(requestDurationArray, 95),
//         p99: calculatePercentile(requestDurationArray, 99)
//     };

//     res.json(GETmetricData);

// });


app.get("/metrics", async (req, res) => {
    try {
        const metricsData = await client.register.metrics();

        res.set("Content-Type", client.register.contentType);
        res.send(metricsData);

    } catch (error) {
        console.error("Prometheus metrics error:", error);
        res.status(500).send("Unable to generate metrics");
    }
});


app.post("/chat", async (req, res) => {
    const prompt = req.body?.prompt;

    // 1. Validate the client's request
    if (typeof prompt !== "string" || !prompt.trim()) {
        return res.status(400).json({
            error: "A valid prompt is required"
        });
    }

    const requestStartTime = performance.now();
    let firstTokenReceived = false;

    // ? Think of controller as a remote control for cancelling an asynchronous operation.

    const controller = new AbortController();
    let clientDisconnected = false;

    res.on("close", () => { //event listener on close
        // "close" also fires after a normal response.
        // Only treat it as a disconnect if the response did not finish.
        if (!res.writableEnded) {
            clientDisconnected = true;

            console.log("Client disconnected. Cancelling inference...");

            controller.abort();
        }
    });


    try {
        // 2. Send a streaming request to Ollama
        const response = await fetch(
            `${OLLAMA_URL}/api/generate`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    model: "llama3.2:latest",
                    prompt: prompt,
                    stream: true,
                    // options: {
                    //     num_predict: 100
                    // }
                }),
                signal: controller.signal,

            })

        if (!response.ok) {
            return res.status(502).json({
                error: "Ollama returned an error",
                status: response.status
            });
        }

        if (!response.body) {
            return res.status(502).json({
                error: "Ollama returned an empty response stream"
            });
        }

        // 3. Tell the client that we are sending plain text
        res.status(200);
        res.setHeader("Content-Type", "text/plain; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache");
        res.setHeader("X-Accel-Buffering", "no");


        //*  ----- STREAMING THE CHUNKS  -----

        // 4. Prepare to read the stream
        const reader = response.body.getReader();
        const decoder = new TextDecoder("utf-8");

        let buffer = "";

        try {
            while (true) {
                const { done, value } = await reader.read();

                if (done) {
                    break;
                }

                // Convert incoming bytes into text
                buffer += decoder.decode(value, { stream: true });

                // Extract complete newline-delimited JSON records
                const lines = buffer.split("\n");

                // Keep the final piece; it may be an incomplete JSON line
                buffer = lines.pop() ?? "";

                for (const line of lines) {
                    if (!line.trim()) {
                        continue;
                    }

                    const data = JSON.parse(line);

                    // Forward generated text immediately
                    if (data.response) {

                        // Calculate TTFT only when the first actual generated text arrives
                        if (!firstTokenReceived) {
                            const requestTTFT = performance.now() - requestStartTime;

                            metrics.totalTTFT += requestTTFT;

                            ttftHistogram.observe(requestTTFT / 1000);

                            console.log(`TTFT: ${requestTTFT} ms`);

                            firstTokenReceived = true;
                            metrics.ttftCount++;
                        }

                        // Avoid writing to a disconnected client
                        if (clientDisconnected || res.destroyed) {
                            return;
                        }

                        res.write(data.response);
                    }

                    // Ollama signals completion with done: true - by this ollama signals us that token generation is finished
                    if (data.done) {
                        metrics.totalGeneratedTokens += data.eval_count ?? 0;
                        metrics.totalGenerationDuration += data.eval_duration ?? 0;

                        // Prometheus metrics
                        generatedTokensCounter.inc(data.eval_count ?? 0);

                        if (data.eval_duration != null) {
                            generationDurationCounter.inc(data.eval_duration / 1e9);

                            addToRollingWindow(generationTimes, data.eval_duration);
                        }

                        res.end();
                        return;
                    }
                }
            }

            // Flush any remaining decoded text
            buffer += decoder.decode();

            // Process a final record if it has no trailing newline
            if (buffer.trim()) {
                const data = JSON.parse(buffer);

                // Forward generated text immediately
                if (data.response) {

                    // Calculate TTFT only when the first actual generated text arrives
                    if (!firstTokenReceived) {
                        const requestTTFT = performance.now() - requestStartTime;

                        metrics.totalTTFT += requestTTFT;

                        ttftHistogram.observe(requestTTFT / 1000);

                        console.log(`TTFT: ${requestTTFT} ms`);

                        firstTokenReceived = true;
                        metrics.ttftCount++;
                    }

                    if (clientDisconnected || res.destroyed) {
                        return;
                    }

                    res.write(data.response);
                }

                // Ollama signals completion with done: true - by this ollama signals us that token generation is finished
                if (data.done) {
                    metrics.totalGeneratedTokens += data.eval_count ?? 0;
                    metrics.totalGenerationDuration += data.eval_duration ?? 0;

                    // Prometheus metrics
                    generatedTokensCounter.inc(data.eval_count ?? 0);

                    if (data.eval_duration != null) {
                        generationDurationCounter.inc(data.eval_duration / 1e9);

                        addToRollingWindow(generationTimes, data.eval_duration);
                    }
                }
            }

            if (!clientDisconnected && !res.destroyed && !res.writableEnded) {
                res.end();
            }

        } finally {
            reader.releaseLock();
        }

    } catch (error) {

        // Client intentionally disconnected
        if (clientDisconnected) {
            console.log("Inference cancelled due to client disconnect");
            return;
        }

        console.error("Inference request failed:", error.message);

        // If streaming has started, we cannot replace it with a JSON error
        if (res.destroyed) {
            return;
        }

        if (res.headersSent) {
            res.destroy(error);
        } else {
            res.status(502).json({
                error: "Could not connect to the inference server"
            });
        }
    }
});


app.listen(PORT, "0.0.0.0", () => {
    console.log(`Gateway running at http://localhost:${PORT}`);
});
