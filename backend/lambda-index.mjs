
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  ScanCommand,
  PutCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "node:crypto";

const client = DynamoDBDocumentClient.from(
  new DynamoDBClient({})
);

const TABLE = process.env.TABLE_NAME || "WinterCareRecords";

const ALLOWED_ORIGIN =
  "https://kanubuddibhanuramchaitanyakumar.github.io";

const ALLOWED_ITEMS = new Set([
  "blanket",
  "sweater",
  "jacket",
]);

const MAX_ALLOCATION_SOURCES = 40;
const MAX_RETRIES = 3;

function json(statusCode, body) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
      "Access-Control-Allow-Headers": "content-type",
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    },
    body: JSON.stringify(body),
  };
}

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

async function getAllRecords() {
  const records = [];
  let lastKey;

  do {
    const result = await client.send(
      new ScanCommand({
        TableName: TABLE,
        ConsistentRead: true,
        ExclusiveStartKey: lastKey,
      })
    );

    records.push(...(result.Items || []));
    lastKey = result.LastEvaluatedKey;
  } while (lastKey);

  return records;
}

// Validate all incoming donation and request data.
function validateInput(input) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    return "Request must be a JSON object";
  }

  if (!["donation", "request"].includes(input.type)) {
    return "Type must be donation or request";
  }

  for (const field of ["name", "item", "city"]) {
    if (
      typeof input[field] !== "string" ||
      !input[field].trim() ||
      input[field].trim().length > 100
    ) {
      return `${field} is required and must be under 100 characters`;
    }
  }

  // Only supported winter essentials are accepted.
  if (!ALLOWED_ITEMS.has(normalize(input.item))) {
    return "Invalid item. Choose Blanket, Sweater, or Jacket";
  }

  if (
    !Number.isInteger(input.quantity) ||
    input.quantity < 1 ||
    input.quantity > 100000
  ) {
    return "Quantity must be between 1 and 100000";
  }

  return null;
}

function getAllocationTotals(records) {
  const byRequest = new Map();
  const byDonation = new Map();

  for (const record of records) {
    if (record.type !== "allocation") continue;

    const quantity = Number(record.quantity) || 0;

    byRequest.set(
      record.requestId,
      (byRequest.get(record.requestId) || 0) + quantity
    );

    byDonation.set(
      record.donationId,
      (byDonation.get(record.donationId) || 0) + quantity
    );
  }

  return { byRequest, byDonation };
}

function getPendingQuantity(request, allocatedSoFar) {
  if (request.pendingQuantity !== undefined) {
    return Math.max(
      0,
      Number(request.pendingQuantity) || 0
    );
  }

  return Math.max(
    0,
    (Number(request.quantity) || 0) - allocatedSoFar
  );
}

function isOlderFirst(a, b) {
  const timeCompare = String(a.createdAt || "").localeCompare(
    String(b.createdAt || "")
  );

  return timeCompare ||
    String(a.recordId).localeCompare(String(b.recordId));
}

// Save donation and process pending requests.
async function saveDonation(input) {
  const now = new Date().toISOString();

  const donation = {
    recordId: randomUUID(),
    type: "donation",
    name: input.name.trim(),
    item: input.item.trim(),
    city: input.city.trim(),
    quantity: input.quantity,
    allocatedQuantity: 0,
    remainingQuantity: input.quantity,
    createdAt: now,
  };

  await client.send(
    new PutCommand({
      TableName: TABLE,
      Item: donation,
      ConditionExpression: "attribute_not_exists(recordId)",
    })
  );

  const allocations = await processPendingRequests();

  return { donation, allocations };
}

// Process pending requests in FIFO order.
async function processPendingRequests() {
  const completedAllocations = [];

  const initialRecords = await getAllRecords();
  const { byRequest } = getAllocationTotals(initialRecords);

  const pendingRequests = initialRecords
    .filter(record => record.type === "request")
    .filter(record =>
      getPendingQuantity(
        record,
        byRequest.get(record.recordId) || 0
      ) > 0
    )
    .sort(isOlderFirst);

  for (const pendingRequest of pendingRequests) {
    const result = await allocateOneRequest(
      pendingRequest.recordId
    );

    if (result && result.allocations.length > 0) {
      completedAllocations.push(...result.allocations);
    }
  }

  return completedAllocations;
}

// Atomically allocate available donations to one request.
async function allocateOneRequest(requestId) {
  for (
    let attempt = 1;
    attempt <= MAX_RETRIES;
    attempt++
  ) {
    const records = await getAllRecords();

    const request = records.find(
      record =>
        record.recordId === requestId &&
        record.type === "request"
    );

    if (!request) return null;

    const { byRequest, byDonation } =
      getAllocationTotals(records);

    const previouslyAllocated =
      byRequest.get(requestId) || 0;

    const needed = getPendingQuantity(
      request,
      previouslyAllocated
    );

    if (needed <= 0) return null;

    const donations = records
      .filter(record => record.type === "donation")
      .filter(record =>
        normalize(record.item) === normalize(request.item) &&
        normalize(record.city) === normalize(request.city)
      )
      .sort(isOlderFirst);

    let remainingNeeded = needed;
    const matches = [];

    for (const donation of donations) {
      const available =
        donation.remainingQuantity === undefined
          ? Math.max(
              0,
              (Number(donation.quantity) || 0) -
              (byDonation.get(donation.recordId) || 0)
            )
          : Math.max(
              0,
              Number(donation.remainingQuantity) || 0
            );

      if (available <= 0 || remainingNeeded <= 0) {
        continue;
      }

      const take = Math.min(
        available,
        remainingNeeded
      );

      matches.push({ donation, quantity: take });
      remainingNeeded -= take;

      if (
        remainingNeeded === 0 ||
        matches.length >= MAX_ALLOCATION_SOURCES
      ) {
        break;
      }
    }

    if (matches.length === 0) return null;

    const newlyAllocated = needed - remainingNeeded;
    const totalAllocated =
      previouslyAllocated + newlyAllocated;

    const totalPending = Math.max(
      0,
      Number(request.quantity) - totalAllocated
    );

    const status =
      totalPending === 0
        ? "Allocated"
        : "Partially allocated";

    const now = new Date().toISOString();

    const transactItems = [
      {
        Update: {
          TableName: TABLE,
          Key: { recordId: requestId },
          UpdateExpression:
            "SET allocatedQuantity = :allocated, pendingQuantity = :pending, #status = :status, updatedAt = :updatedAt",
          ConditionExpression:
            "attribute_exists(recordId) AND (attribute_not_exists(pendingQuantity) OR pendingQuantity = :expectedPending)",
          ExpressionAttributeNames: {
            "#status": "status",
          },
          ExpressionAttributeValues: {
            ":allocated": totalAllocated,
            ":pending": totalPending,
            ":status": status,
            ":updatedAt": now,
            ":expectedPending": needed,
          },
        },
      },
    ];

    for (const match of matches) {
      const donation = match.donation;
      const take = match.quantity;

      const allocation = {
        recordId: randomUUID(),
        type: "allocation",
        requestId,
        donationId: donation.recordId,
        donorName: donation.name,
        receiverName: request.name,
        item: request.item,
        city: request.city,
        quantity: take,
        createdAt: now,
      };

      transactItems.push({
        Update: {
          TableName: TABLE,
          Key: { recordId: donation.recordId },
          UpdateExpression:
            "SET remainingQuantity = if_not_exists(remainingQuantity, quantity) - :take, allocatedQuantity = if_not_exists(allocatedQuantity, :zero) + :take",
          ConditionExpression:
            "attribute_exists(recordId) AND ((attribute_not_exists(remainingQuantity) AND quantity >= :take) OR remainingQuantity >= :take)",
          ExpressionAttributeValues: {
            ":take": take,
            ":zero": 0,
          },
        },
      });

      transactItems.push({
        Put: {
          TableName: TABLE,
          Item: allocation,
          ConditionExpression: "attribute_not_exists(recordId)",
        },
      });
    }

    try {
      await client.send(
        new TransactWriteCommand({
          TransactItems: transactItems,
        })
      );

      return {
        requestId,
        status,
        allocations: matches.map(match => ({
          donor: match.donation.name,
          receiver: request.name,
          item: request.item,
          city: request.city,
          quantity: match.quantity,
        })),
      };
    } catch (error) {
      if (error.name === "TransactionCanceledException") {
        console.error(
          "Allocation transaction failed",
          {
            requestId,
            attempt,
            message: error.message,
            cancellationReasons: error.CancellationReasons,
          }
        );

        if (attempt < MAX_RETRIES) {
          continue;
        }

        return null;
      }

      throw error;
    }
  }

  return null;
}

export const handler = async event => {
  const method = event.requestContext?.http?.method;

  try {
    if (method === "OPTIONS") {
      return json(200, { success: true });
    }

    if (method === "GET") {
      const records = await getAllRecords();

      records.sort((a, b) =>
        String(b.createdAt || "").localeCompare(
          String(a.createdAt || "")
        )
      );

      return json(200, {
        success: true,
        count: records.length,
        records,
      });
    }

    if (method === "POST") {
      let input;

      try {
        const rawBody = event.isBase64Encoded
          ? Buffer.from(event.body || "", "base64").toString("utf8")
          : event.body || "{}";

        input = JSON.parse(rawBody);
      } catch {
        return json(400, {
          success: false,
          error: "Invalid JSON body",
        });
      }

      const validationError = validateInput(input);

      if (validationError) {
        return json(400, {
          success: false,
          error: validationError,
        });
      }

      if (input.type === "donation") {
        const result = await saveDonation(input);

        return json(201, {
          success: true,
          message: "Donation saved and pending requests checked",
          record: result.donation,
          allocations: result.allocations,
        });
      }

      const now = new Date().toISOString();

      const request = {
        recordId: randomUUID(),
        type: "request",
        name: input.name.trim(),
        item: input.item.trim(),
        city: input.city.trim(),
        quantity: input.quantity,
        allocatedQuantity: 0,
        pendingQuantity: input.quantity,
        status: "Pending",
        createdAt: now,
      };

      await client.send(
        new PutCommand({
          TableName: TABLE,
          Item: request,
          ConditionExpression: "attribute_not_exists(recordId)",
        })
      );

      const allocations = await processPendingRequests();

      const updatedRecords = await getAllRecords();

      const updatedRequest = updatedRecords.find(
        record => record.recordId === request.recordId
      );

      return json(201, {
        success: true,
        message: "Request saved and pending requests processed",
        request: updatedRequest || request,
        allocations,
      });
    }

    return json(405, {
      success: false,
      error: "Method not allowed",
    });
  } catch (error) {
    console.error("WinterCare API Error:", error);

    return json(error.statusCode || 500, {
      success: false,
      error: "Internal server error",
    });
  }
};
