
const fs = require("fs");
const path = require("path");

// Permanent local storage file
const DATA_FILE = path.join(__dirname, "data.json");

let records = [];

// Load previously saved records
function loadRecords() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const data = fs.readFileSync(DATA_FILE, "utf8");
            records = JSON.parse(data);

            if (!Array.isArray(records)) {
                throw new Error("Invalid database format");
            }
        } else {
            records = [];
            saveRecords();
        }
    } catch (error) {
        console.error("Database loading error:", error);
        throw error;
    }
}

// Save records permanently
function saveRecords() {
    const tempFile = DATA_FILE + ".tmp";

    fs.writeFileSync(
        tempFile,
        JSON.stringify(records, null, 2),
        "utf8"
    );

    fs.renameSync(tempFile, DATA_FILE);
}

// Load data when backend starts
loadRecords();

// Lambda-compatible API handler
exports.handler = async (event) => {
    try {
        const method =
            event.requestContext?.http?.method || "GET";

        // Handle browser preflight
        if (method === "OPTIONS") {
            return response(200, {
                message: "CORS request successful"
            });
        }

        // GET: Return all saved records
        if (method === "GET") {
            return response(200, {
                message: "WinterCare API is running",
                status: "success",
                records: records
            });
        }

        // POST: Save donation or request
        if (method === "POST") {
            let body;

            try {
                body = JSON.parse(event.body || "{}");
            } catch {
                return response(400, {
                    message: "Invalid JSON data"
                });
            }

            if (!["donation", "request"].includes(body.type)) {
                return response(400, {
                    message: "Invalid record type"
                });
            }

            const name = String(body.name || "").trim();
            const item = String(body.item || "").trim();
            const city = String(body.city || "").trim();
            const quantity = Number(body.quantity);

            if (
                !name ||
                !item ||
                !city ||
                !Number.isInteger(quantity) ||
                quantity <= 0
            ) {
                return response(400, {
                    message: "Please provide valid input"
                });
            }

            // Keep ID compatible with frontend
            const id = body.id ||
                Date.now().toString() +
                Math.random().toString(36).slice(2);

            const record = {
                id: id,
                recordId: id,
                type: body.type,
                name: name,
                item: item,
                city: city,
                quantity: quantity,
                createdAt: new Date().toISOString()
            };

            records.push(record);

            // Write to permanent file
            saveRecords();

            return response(201, {
                message: "Record saved successfully",
                status: "success",
                record: record
            });
        }

        return response(405, {
            message: "Method not allowed"
        });

    } catch (error) {
        console.error("API error:", error);

        return response(500, {
            message: "Internal server error"
        });
    }
};

// Standard API response
function response(statusCode, data) {
    return {
        statusCode: statusCode,
        headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "Content-Type",
            "Access-Control-Allow-Methods": "GET,POST,OPTIONS"
        },
        body: JSON.stringify(data)
    };
}
