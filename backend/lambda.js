
const {
    DynamoDBClient
} = require("@aws-sdk/client-dynamodb");

const {
    DynamoDBDocumentClient,
    PutCommand,
    ScanCommand
} = require("@aws-sdk/lib-dynamodb");

const { randomUUID } = require("crypto");

const client = new DynamoDBClient({});
const db = DynamoDBDocumentClient.from(client);

const TABLE_NAME = process.env.TABLE_NAME || "WinterCareRecords";

exports.handler = async (event) => {
    try {
        const method =
            event.requestContext?.http?.method ||
            event.httpMethod ||
            "GET";

        if (method === "OPTIONS") {
            return response(200, {});
        }

        // GET: Fetch all donations and requests
        if (method === "GET") {
            const result = await db.send(
                new ScanCommand({
                    TableName: TABLE_NAME
                })
            );

            return response(200, {
                message: "WinterCare API is running",
                status: "success",
                records: result.Items || []
            });
        }

        // POST: Save donation or request
        if (method === "POST") {
            const body = JSON.parse(event.body || "{}");

            if (!["donation", "request"].includes(body.type)) {
                return response(400, {
                    message: "Invalid record type"
                });
            }

            if (
                !body.name?.trim() ||
                !body.item?.trim() ||
                !body.city?.trim() ||
                !Number.isInteger(Number(body.quantity)) ||
                Number(body.quantity) <= 0
            ) {
                return response(400, {
                    message: "Invalid input"
                });
            }

            const record = {
                recordId: randomUUID(),
                type: body.type,
                name: body.name.trim(),
                item: body.item.trim(),
                city: body.city.trim(),
                quantity: Number(body.quantity),
                createdAt: new Date().toISOString()
            };

            await db.send(
                new PutCommand({
                    TableName: TABLE_NAME,
                    Item: record
                })
            );

            return response(201, {
                message: "Record saved successfully",
                record
            });
        }

        return response(405, {
            message: "Method not allowed"
        });

    } catch (error) {
        console.error("WinterCare API error:", error);

        return response(500, {
            message: "Internal server error"
        });
    }
};

function response(statusCode, data) {
    return {
        statusCode,
        headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Headers": "Content-Type",
            "Access-Control-Allow-Methods": "GET,POST,OPTIONS"
        },
        body: JSON.stringify(data)
    };
}
