
import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
    vus: 30,
    iterations: 30,
};

export default function () {
    const response = http.post(
        "http://localhost:3000/chat",
        JSON.stringify({
            prompt: "Explain what an API gateway is in two sentences."
        }),
        {
            headers: {
                "Content-Type": "application/json",
            },
        }
    );


    console.log(`Status: ${response.status}`);

    if (response.status !== 200) {
        console.log(`Error response: ${response.body}`);
    }

    check(response, {
        "status is 200": (r) => r.status === 200,
    });


}
