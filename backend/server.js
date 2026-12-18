
const http = require("http");
const { handler } = require("./index");

const server = http.createServer(async (req, res) => {
    // CORS headers
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, OPTIONS"
    );
    res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type"
    );

    // Handle browser preflight request
    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    let body = "";

    req.on("data", chunk => {
        body += chunk;

        if (body.length > 1e6) {
            req.destroy();
        }
    });

    req.on("end", async () => {
        try {
            const event = {
                requestContext: {
                    http: { method: req.method }
                },
                body: body || null
            };

            const result = await handler(event);

            res.writeHead(result.statusCode || 200, {
                "Content-Type": "application/json",
                ...result.headers,
                "Access-Control-Allow-Origin": "*"
            });

            res.end(result.body || "{}");

        } catch (error) {
            console.error("Server error:", error);

            res.writeHead(500, {
                "Content-Type": "application/json"
            });

            res.end(JSON.stringify({
                status: "error",
                message: "Internal server error"
            }));
        }
    });
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
    console.log(`WinterCare API running on port ${PORT}`);
});
