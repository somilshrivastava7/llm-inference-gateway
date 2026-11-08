
const CAPACITY = 5;
const REFILL_RATE = 1 / 10; // tokens per second

const buckets = new Map();

export function rateLimiter(req, res, next) {
    
    //? Identify the client by its IP address  --  we use req.ip **
    
    const clientId = req.ip;
    const now = Date.now();

    let bucket = buckets.get(clientId);


    if (!bucket) {
        bucket = {
            tokens: CAPACITY,
            lastRefill: now
        };
    }


    const elapsedSeconds = (now - bucket.lastRefill) / 1000;

    bucket.tokens = Math.min(
        CAPACITY,
        bucket.tokens + elapsedSeconds * REFILL_RATE
    );

    bucket.lastRefill = now;

    if (bucket.tokens < 1) {
        buckets.set(clientId, bucket);

        return res.status(429).json({
            error: "Too many requests. Please try again later."
        });
    }

    // Consume one token
    bucket.tokens -= 1;
    buckets.set(clientId, bucket);

    next();
}
