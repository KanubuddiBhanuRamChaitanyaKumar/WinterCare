
const API_URL =
  "https://l66xpg6b92.execute-api.ap-south-1.amazonaws.com/records";

let donations = [];
let requests = [];
let allocations = [];

const byId = (id) => document.getElementById(id);

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

// ------------------------------
// AWS API
// ------------------------------

async function apiRequest(method, record = null) {
  const options = { method, headers: {} };

  if (record) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(record);
  }

  const response = await fetch(API_URL, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.error || data.message || `API Error: ${response.status}`
    );
  }

  return data;
}

async function sendToAPI(record) {
  return apiRequest("POST", record);
}

async function loadFromAPI() {
  const data = await apiRequest("GET");

  const records = Array.isArray(data.records)
    ? data.records
    : [];

  donations = records.filter(
    record => record.type === "donation"
  );

  requests = records.filter(
    record => record.type === "request"
  );

  allocations = records.filter(
    record => record.type === "allocation"
  );

  updateDashboard();

  const status = byId("connectionStatus");

  if (status) {
    status.textContent = "Connected · AWS Live Database";
    if (status.parentElement) {
      status.parentElement.style.color = "#27845b";
    }
  }
}

// ------------------------------
// PERSISTED ALLOCATION DATA
// ------------------------------

function getAllocationDetails(request) {
  const saved = allocations.filter(
    allocation => allocation.requestId === request.recordId
  );

  const sources = saved.map(allocation => ({
    donor: allocation.donorName || "Community donor",
    donationId: allocation.donationId,
    quantity: Number(allocation.quantity) || 0
  }));

  const allocationFromRecords = sources.reduce(
    (sum, source) => sum + source.quantity,
    0
  );

  // Supports older request records too.
  const allocated = Math.max(
    allocationFromRecords,
    Number(request.allocatedQuantity) || 0
  );

  const quantity = Number(request.quantity) || 0;
  const pending = Math.max(0, quantity - allocated);

  let status = "Pending";

  if (pending === 0 && quantity > 0) {
    status = "Allocated";
  } else if (allocated > 0) {
    status = "Partially allocated";
  }

  return {
    request,
    allocated,
    pending,
    sources,
    status
  };
}

function getDonationRemaining(donation) {
  const savedAllocations = allocations
    .filter(
      allocation => allocation.donationId === donation.recordId
    )
    .reduce(
      (sum, allocation) =>
        sum + (Number(allocation.quantity) || 0),
      0
    );

  // Use the actual persisted stock value when available.
  if (Number.isFinite(Number(donation.remainingQuantity))) {
    return Math.max(
      0,
      Number(donation.remainingQuantity)
    );
  }

  // Backward compatibility for older donation records.
  return Math.max(
    0,
    (Number(donation.quantity) || 0) - savedAllocations
  );
}

// ------------------------------
// DASHBOARD
// ------------------------------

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

function updateDashboard() {
  const requestDetails = requests.map(
    getAllocationDetails
  );

  const totalDonated = donations.reduce(
    (sum, donation) =>
      sum + (Number(donation.quantity) || 0),
    0
  );

  const totalAllocated = allocations.reduce(
    (sum, allocation) =>
      sum + (Number(allocation.quantity) || 0),
    0
  );

  const totalRemaining = donations.reduce(
    (sum, donation) =>
      sum + getDonationRemaining(donation),
    0
  );

  const pendingRequests = requestDetails.filter(
    detail => detail.pending > 0
  ).length;

  if (byId("donationCount")) {
    byId("donationCount").textContent = donations.length;
  }

  if (byId("requestCount")) {
    byId("requestCount").textContent = requests.length;
  }

  if (byId("allocatedCount")) {
    byId("allocatedCount").textContent = totalAllocated;
  }

  if (byId("remainingCount")) {
    byId("remainingCount").textContent = totalRemaining;
  }

  // Optional pending request counter, if present in HTML.
  if (byId("pendingCount")) {
    byId("pendingCount").textContent = pendingRequests;
  }

  // ------------------------------
  // DONATION STOCK
  // ------------------------------

  const stockList = byId("stockList");

  if (stockList) {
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
      const remaining = getDonationRemaining(donation);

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
          `${remaining} / ${donation.quantity} left`
        )
      );

      stockList.append(row);
    });
  }

  // ------------------------------
  // ALLOCATION RESULTS
  // ------------------------------

  const results = byId("results");

  if (results) {
    results.replaceChildren();

    if (requestDetails.length === 0) {
      results.append(
        makeElement(
          "div",
          "empty-state",
          "No requests yet. Matching results will appear here."
        )
      );
    }

    requestDetails.forEach(detail => {
      const row = makeElement("div", "data-row");
      const info = makeElement("div");

      info.append(
        makeElement(
          "strong",
          "",
          `${detail.request.name} · ${detail.request.item}`
        )
      );

      const sourceText = detail.sources.length
        ? detail.sources
            .map(
              source =>
                `${source.donor} (${source.quantity})`
            )
            .join(", ")
        : `No matching stock in ${detail.request.city}`;

      info.append(
        makeElement(
          "small",
          "",
          `${detail.request.city} · ${sourceText}${
            detail.pending > 0
              ? ` · ${detail.pending} still needed`
              : ""
          }`
        )
      );

      const statusClass =
        detail.status === "Allocated"
          ? "status-allocated"
          : detail.status === "Partially allocated"
          ? "status-partial"
          : "status-pending";

      row.append(
        info,
        makeElement(
          "span",
          `status-pill ${statusClass}`,
          detail.status
        )
      );

      results.append(row);
    });
  }
}

// ------------------------------
// FORM MESSAGES
// ------------------------------

function setMessage(id, message, isError = false) {
  const element = byId(id);

  if (!element) return;

  element.textContent = message;
  element.classList.toggle("error", isError);
}

// ------------------------------
// DONATION / REQUEST SUBMISSION
// ------------------------------

async function submitRecord(event, config) {
  event.preventDefault();

  const form = event.currentTarget;

  const quantity = Number(byId(config.quantity).value);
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

    const result = await sendToAPI(record);

    // Always reload the persisted database state.
    await loadFromAPI();

    form.reset();

    if (config.type === "request") {
      const requestResult = result.request;

      const allocated =
        Number(requestResult?.allocatedQuantity) || 0;

      const pending =
        Number(requestResult?.pendingQuantity) || 0;

      let message;

      if (pending === 0) {
        message =
          `Success! All ${allocated} requested items have been allocated.`;
      } else if (allocated > 0) {
        message =
          `${allocated} items allocated successfully. ${pending} still needed.`;
      } else {
        message =
          "Request recorded successfully. Matching stock is not available yet.";
      }

      setMessage(config.message, message);

    } else {
      setMessage(config.message, config.success);
    }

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

// ------------------------------
// FORM EVENT LISTENERS
// ------------------------------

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
        "Your request has been recorded successfully."
    })
);

// ------------------------------
// INITIAL AWS CONNECTION
// ------------------------------

loadFromAPI().catch(error => {
  console.error("AWS Connection Error:", error);

  const status = byId("connectionStatus");

  if (status) {
    status.textContent = "AWS API Connection Failed";

    if (status.parentElement) {
      status.parentElement.style.color = "#b66a56";
    }
  }

  setMessage(
    "donationMessage",
    `Unable to connect to AWS: ${error.message}`,
    true
  );
});
