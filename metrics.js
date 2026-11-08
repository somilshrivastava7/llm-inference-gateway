export const metrics = {
    totalRequest: 0,
    totalSuccessfulRequests: 0,
    totalFailedRequests: 0,
    totalRequestDuration: 0,
    totalTTFT: 0,
    ttftCount: 0,
    totalGeneratedTokens: 0,
    totalGenerationDuration: 0
};

export const requestDurationArray = [];  //* it keeps log of whole duration req+response
export const generationTimes = [];  //*  it keeps the log of generation by the LLM 


// ! CREATING A GENERAL FUNCTION TO CALCULATE PERCENTILE  p50 , p90 , p95 ,p99 etc..




export function calculatePercentile(arr, percentile) {
    if (arr.length === 0) return 0;

    const sorted = [...arr].sort((a, b) => a - b);

    // Calculate the index using the nearest-rank formula
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;

    // Return the value at that index
    return sorted[index];
}


export function addToRollingWindow(arr, value) {
    // Add the new value
    arr.push(value);
    // If length exceeds 1000, remove the oldest value
    if (arr.length > 1000) {
        arr.shift();
    }
}


export function metricsFunc(req, res, next) {
    metrics.totalRequest++;


    const startTime = performance.now();

    res.on("finish", () => {



        if (res.statusCode < 400) {
            metrics.totalSuccessfulRequests++;
            console.log("Success...")
        } else {
            metrics.totalFailedRequests++;
            console.log("Failed...")
        }

        const duration = performance.now() - startTime;
        addToRollingWindow(requestDurationArray, duration);
        metrics.totalRequestDuration += duration;
    });


    next();
}



