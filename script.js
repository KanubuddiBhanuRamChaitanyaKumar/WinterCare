
const API_URL =
  "https://l66xpg6b92.execute-api.ap-south-1.amazonaws.com/records";

let donations = [];
let requests = [];
let allocations = [];

const byId = (id) => document.getElementById(id);

function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

// =====================================
// AWS API
// =====================================

async function apiRequest(method, record = null) {
  const options = {
    method,
    headers: {}
  };

  if (record) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(record);
  }

  const response = await fetch(API_URL, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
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

// =====================================
// ALLOCATION DETAILS
// =====================================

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

  if (
    donation.remainingQuantity !== undefined &&
    donation.remainingQuantity !== null &&
    Number.isFinite(Number(donation.remainingQuantity))
  ) {
    return Math.max(0, Number(donation.remainingQuantity));
  }

  return Math.max(
    0,
    (Number(donation.quantity) || 0) - savedAllocations
  );
}

// =====================================
// SAFE ELEMENT CREATION
// =====================================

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

// =====================================
// IMPACT DASHBOARD
// =====================================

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

  const peopleHelped = requestDetails.filter(
    detail => detail.status === "Allocated"
  ).length;

  const totalRequested = requestDetails.reduce(
    (sum, detail) =>
      sum + (Number(detail.request.quantity) || 0),
    0
  );

  const fulfilledQuantity = requestDetails.reduce(
    (sum, detail) => sum + detail.allocated,
    0
  );

  const itemsNeeded = requestDetails.reduce(
    (sum, detail) => sum + detail.pending,
    0
  );

  const fulfilmentRate = totalRequested > 0
    ? Math.min(
        100,
        Math.round(
          (fulfilledQuantity / totalRequested) * 100
        )
      )
    : 0;

  // Existing dashboard metrics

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

  if (byId("pendingCount")) {
    byId("pendingCount").textContent = pendingRequests;
  }

  // New impact metrics

  if (byId("peopleHelped")) {
    byId("peopleHelped").textContent = peopleHelped;
  }

  if (byId("itemsNeeded")) {
    byId("itemsNeeded").textContent = itemsNeeded;
  }

  if (byId("fulfilmentRate")) {
    byId("fulfilmentRate").textContent =
      `${fulfilmentRate}%`;
  }

  // Progress bar

  if (byId("fulfilmentProgress")) {
    byId("fulfilmentProgress").style.width =
      `${fulfilmentRate}%`;
  }

  if (byId("fulfilmentRateLabel")) {
    byId("fulfilmentRateLabel").textContent =
      `${fulfilmentRate}% completed`;
  }

  if (byId("fulfilmentProgress")?.parentElement) {
    byId("fulfilmentProgress").parentElement.setAttribute(
      "aria-valuenow",
      String(fulfilmentRate)
    );
  }

  // =====================================
  // DONATION STOCK
  // =====================================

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
          `Donated by ${donation.name || "Community donor"}`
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

  // =====================================
  // SMART ALLOCATION RESULTS
  // =====================================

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

// =====================================
// FORM MESSAGES
// =====================================

function setMessage(id, message, isError = false) {
  const element = byId(id);

  if (!element) return;

  element.textContent = message;
  element.classList.toggle("error", isError);
}

// =====================================
// FORM SUBMISSION
// =====================================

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
    quantity < 1 ||
    quantity > 100000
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

  if (!button) return;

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
      setMessage(
        config.message,
        config.success
      );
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

// =====================================
// FORM EVENT LISTENERS
// =====================================

const donationForm = byId("donationForm");
const requestForm = byId("requestForm");

if (donationForm) {
  donationForm.addEventListener(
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
}

if (requestForm) {
  requestForm.addEventListener(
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
}

// =====================================
// INITIAL AWS CONNECTION
// =====================================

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
