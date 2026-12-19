
const API_URL = "https://l66xpg6b92.execute-api.ap-south-1.amazonaws.com/records";

let donations = [];
let requests = [];
let allocations = [];

const byId = (id) => document.getElementById(id);

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// GET and POST requests to AWS API
async function sendToAPI(record) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(record)
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || data.message || `API Error: ${response.status}`
    );
  }

  return data;
}

// Load all records from DynamoDB
async function loadFromAPI() {
  const response = await fetch(API_URL, {
    method: "GET"
  });

  if (!response.ok) {
    throw new Error(`API Error: ${response.status}`);
  }

  const data = await response.json();

  const records = Array.isArray(data.records)
    ? data.records
    : [];

  donations = records.filter(record =>
    record.type === "donation" &&
    Number.isInteger(Number(record.quantity)) &&
    Number(record.quantity) > 0
  );

  requests = records.filter(record =>
    record.type === "request" &&
    Number.isInteger(Number(record.quantity)) &&
    Number(record.quantity) > 0
  );

  updateDashboard();

  byId("connectionStatus").textContent =
    "Connected · AWS Live Database";

  byId("connectionStatus").parentElement.style.color = "#27845b";
}

// Smart allocation algorithm
function processRequests() {
  allocations = [];

  const remaining = Object.fromEntries(
    donations.map(donation => [
      donation.recordId || donation.id,
      Number(donation.quantity) || 0
    ])
  );

  const sortedRequests = [...requests].sort(
    (a, b) =>
      new Date(a.createdAt || 0) -
      new Date(b.createdAt || 0)
  );

  sortedRequests.forEach(request => {
    let needed = Number(request.quantity);
    const sources = [];

    donations.forEach(donation => {
      const id = donation.recordId || donation.id;

      const sameItem =
        String(donation.item).trim().toLowerCase() ===
        String(request.item).trim().toLowerCase();

      const sameCity =
        String(donation.city).trim().toLowerCase() ===
        String(request.city).trim().toLowerCase();

      if (
        sameItem &&
        sameCity &&
        remaining[id] > 0 &&
        needed > 0
      ) {
        const quantity = Math.min(
          remaining[id],
          needed
        );

        remaining[id] -= quantity;
        needed -= quantity;

        sources.push({
          donor: donation.name,
          quantity
        });
      }
    });

    const allocated =
      Number(request.quantity) - needed;

    allocations.push({
      request,
      allocated,
      pending: needed,
      sources,
      status:
        needed === 0
          ? "Allocated"
          : allocated > 0
          ? "Partially allocated"
          : "Pending"
    });
  });

  return remaining;
}

// Create HTML elements safely
function makeElement(tag, className, content) {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (content !== undefined) {
    element.textContent = content;
  }

  return element;
}

// Update dashboard
function updateDashboard() {
  const remaining = processRequests();

  const totalDonated = donations.reduce(
    (sum, donation) =>
      sum + Number(donation.quantity),
    0
  );

  const totalAllocated = allocations.reduce(
    (sum, allocation) =>
      sum + allocation.allocated,
    0
  );

  const totalRemaining = Object.values(remaining).reduce(
    (sum, quantity) => sum + quantity,
    0
  );

  byId("donationCount").textContent =
    donations.length;

  byId("requestCount").textContent =
    requests.length;

  byId("allocatedCount").textContent =
    totalAllocated;

  byId("remainingCount").textContent =
    totalRemaining;

  // Donation stock list
  const stockList = byId("stockList");

  stockList.replaceChildren();

  if (donations.length === 0) {
    stockList.append(
      makeElement(
        "div",
        "empty-state",
        "No donations yet. Be the first to share warmth."
      )
    );
  }

  donations.forEach(donation => {
    const id = donation.recordId || donation.id;

    const row = makeElement("div", "data-row");
    const info = makeElement("div");

    info.append(
      makeElement(
        "strong",
        "",
        `${donation.item} · ${donation.city}`
      )
    );

    info.append(
      makeElement(
        "small",
        "",
        `Donated by ${donation.name}`
      )
    );

    row.append(
      info,
      makeElement(
        "span",
        "quantity-pill",
        `${remaining[id] || 0} / ${donation.quantity} left`
      )
    );

    stockList.append(row);
  });

  // Allocation results
  const results = byId("results");

  results.replaceChildren();

  if (allocations.length === 0) {
    results.append(
      makeElement(
        "div",
        "empty-state",
        "No requests yet. Matching results will appear here."
      )
    );
  }

  allocations.forEach(allocation => {
    const row = makeElement("div", "data-row");
    const info = makeElement("div");

    info.append(
      makeElement(
        "strong",
        "",
        `${allocation.request.name} · ${allocation.request.item}`
      )
    );

    const sourceText = allocation.sources.length
      ? allocation.sources
          .map(source =>
            `${source.donor} (${source.quantity})`
          )
          .join(", ")
      : `No matching stock in ${allocation.request.city}`;

    info.append(
      makeElement(
        "small",
        "",
        `${allocation.request.city} · ${sourceText}${
          allocation.pending
            ? ` · ${allocation.pending} still needed`
            : ""
        }`
      )
    );

    const statusClass =
      allocation.status === "Allocated"
        ? "status-allocated"
        : allocation.status === "Partially allocated"
        ? "status-partial"
        : "status-pending";

    row.append(
      info,
      makeElement(
        "span",
        `status-pill ${statusClass}`,
        allocation.status
      )
    );

    results.append(row);
  });
}

// Display messages
function setMessage(id, message, isError = false) {
  const element = byId(id);

  element.textContent = message;
  element.classList.toggle("error", isError);
}

// Submit donation or assistance request
async function submitRecord(event, config) {
  event.preventDefault();

  const form = event.currentTarget;

  const quantity = Number(
    byId(config.quantity).value
  );

  const name = byId(config.name).value.trim();
  const item = byId(config.item).value;
  const city = byId(config.city).value.trim();

  if (
    !name ||
    !item ||
    !city ||
    !Number.isInteger(quantity) ||
    quantity < 1
  ) {
    setMessage(
      config.message,
      "Please enter valid details and quantity.",
      true
    );
    return;
  }

  const button = form.querySelector(
    "button[type='submit']"
  );

  const originalText = button.textContent;

  button.disabled = true;
  button.textContent = "Submitting...";

  setMessage(config.message, "");

  try {
    const record = {
      type: config.type,
      name,
      item,
      quantity,
      city
    };

    await sendToAPI(record);

    await loadFromAPI();

    form.reset();

    setMessage(
      config.message,
      config.success
    );

  } catch (error) {
    console.error("WinterCare API Error:", error);

    setMessage(
      config.message,
      `Unable to submit: ${error.message}`,
      true
    );

  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

// Donation form
byId("donationForm").addEventListener(
  "submit",
  event =>
    submitRecord(event, {
      type: "donation",
      name: "donor",
      item: "item",
      quantity: "quantity",
      city: "city",
      message: "donationMessage",
      success:
        "Thank you! Your donation has been recorded successfully."
    })
);

// Assistance request form
byId("requestForm").addEventListener(
  "submit",
  event =>
    submitRecord(event, {
      type: "request",
      name: "receiver",
      item: "needed",
      quantity: "requestQuantity",
      city: "requestCity",
      message: "requestMessage",
      success:
        "Your request has been recorded. We will match it with available stock."
    })
);

// Initial AWS connection
loadFromAPI().catch(error => {
  console.error("AWS Connection Error:", error);

  byId("connectionStatus").textContent =
    "AWS API Connection Failed";

  byId("connectionStatus").parentElement.style.color =
    "#b66a56";

  setMessage(
    "donationMessage",
    `Unable to connect to AWS: ${error.message}`,
    true
  );
});
