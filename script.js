
const API_URL = "https://l66xpg6b92.execute-api.ap-south-1.amazonaws.com/records";


let donations = [];
let requests = [];
let allocations = [];

const byId = (id) => document.getElementById(id);

// =====================================
// HELPERS
// =====================================

function normalize(value) {
  return String(value ?? "").trim().toLowerCase();
}

function safeNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function makeElement(tag, className = "", content = "") {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  element.textContent = String(content);

  return element;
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

  let response;

  try {
    response = await fetch(API_URL, options);
  } catch (error) {
    throw new Error(
      "Network connection failed. Please check your internet connection."
    );
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new Error(
      data.error ||
      data.message ||
      `API Error: ${response.status}`
    );
  }

  return data;
}

async function sendToAPI(record) {
  return apiRequest("POST", record);
}

function setConnectionStatus(connected) {
  const status = byId("connectionStatus");

  if (!status) return;

  status.textContent = connected
    ? "Connected · AWS Live Database"
    : "AWS API Connection Failed";

  if (status.parentElement) {
    status.parentElement.style.color = connected
      ? "#27845b"
      : "#b66a56";
  }
}

async function loadFromAPI() {
  const data = await apiRequest("GET");

  const records = Array.isArray(data.records)
    ? data.records
    : [];

  donations = records.filter(
    record => normalize(record.type) === "donation"
  );

  requests = records.filter(
    record => normalize(record.type) === "request"
  );

  allocations = records.filter(
    record => normalize(record.type) === "allocation"
  );

  updateDashboard();
  setConnectionStatus(true);

  return records;
}

// =====================================
// ALLOCATION DETAILS
// =====================================

function getAllocationDetails(request) {
  const saved = allocations.filter(
    allocation =>
      allocation.requestId === request.recordId
  );

  const sources = saved.map(allocation => ({
    donor: allocation.donorName || "Community donor",
    donationId: allocation.donationId,
    quantity: safeNumber(allocation.quantity)
  }));

  const allocationFromRecords = sources.reduce(
    (sum, source) => sum + source.quantity,
    0
  );

  const allocated = Math.max(
    allocationFromRecords,
    safeNumber(request.allocatedQuantity)
  );

  const quantity = safeNumber(request.quantity);

  const pending = Math.max(
    0,
    quantity - allocated
  );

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
      allocation =>
        allocation.donationId === donation.recordId
    )
    .reduce(
      (sum, allocation) =>
        sum + safeNumber(allocation.quantity),
      0
    );

  if (
    donation.remainingQuantity !== undefined &&
    donation.remainingQuantity !== null &&
    Number.isFinite(Number(donation.remainingQuantity))
  ) {
    return Math.max(
      0,
      safeNumber(donation.remainingQuantity)
    );
  }

  return Math.max(
    0,
    safeNumber(donation.quantity) - savedAllocations
  );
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
      sum + safeNumber(donation.quantity),
    0
  );

  const totalAllocated = allocations.reduce(
    (sum, allocation) =>
      sum + safeNumber(allocation.quantity),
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

  // Fully allocated requests.
  // This is not a count of independently verified people.
  const peopleHelped = requestDetails.filter(
    detail => detail.status === "Allocated"
  ).length;

  const totalRequested = requestDetails.reduce(
    (sum, detail) =>
      sum + safeNumber(detail.request.quantity),
    0
  );

  const fulfilledQuantity = requestDetails.reduce(
    (sum, detail) =>
      sum + detail.allocated,
    0
  );

  const itemsNeeded = requestDetails.reduce(
    (sum, detail) =>
      sum + detail.pending,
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

  // =====================================
  // EXISTING DASHBOARD METRICS
  // =====================================

  const metrics = {
    donationCount: donations.length,
    requestCount: requests.length,
    allocatedCount: totalAllocated,
    remainingCount: totalRemaining,
    pendingCount: pendingRequests,
    peopleHelped,
    itemsNeeded,
    fulfilmentRate: `${fulfilmentRate}%`
  };

  Object.entries(metrics).forEach(([id, value]) => {
    const element = byId(id);

    if (element) {
      element.textContent = value;
    }
  });

  // =====================================
  // PROGRESS BAR
  // =====================================

  const progress = byId("fulfilmentProgress");

  if (progress) {
    progress.style.width = `${fulfilmentRate}%`;
    progress.setAttribute(
      "aria-valuenow",
      String(fulfilmentRate)
    );
  }

  if (progress?.parentElement) {
    progress.parentElement.setAttribute(
      "aria-valuenow",
      String(fulfilmentRate)
    );

    progress.parentElement.setAttribute(
      "aria-valuemin",
      "0"
    );

    progress.parentElement.setAttribute(
      "aria-valuemax",
      "100"
    );
  }

  const progressLabel = byId("fulfilmentRateLabel");

  if (progressLabel) {
    progressLabel.textContent =
      `${fulfilmentRate}% completed`;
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
          `${remaining} / ${safeNumber(donation.quantity)} left`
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
          `${detail.request.name || "Receiver"} · ${detail.request.item}`
        )
      );

      const sourceText = detail.sources.length
        ? detail.sources
            .map(source =>
              `${source.donor} (${source.quantity})`
            )
            .join(", ")
        : `No matching stock in ${detail.request.city}`;

      const pendingText = detail.pending > 0
        ? ` · ${detail.pending} still needed`
        : "";

      info.append(
        makeElement(
          "small",
          "",
          `${detail.request.city} · ${sourceText}${pendingText}`
        )
      );

      let statusClass = "status-pending";

      if (detail.status === "Allocated") {
        statusClass = "status-allocated";
      } else if (detail.status === "Partially allocated") {
        statusClass = "status-partial";
      }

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

  const nameInput = byId(config.name);
  const itemInput = byId(config.item);
  const quantityInput = byId(config.quantity);
  const cityInput = byId(config.city);

  if (
    !nameInput ||
    !itemInput ||
    !quantityInput ||
    !cityInput
  ) {
    setMessage(
      config.message,
      "Form configuration error. Please refresh the page.",
      true
    );
    return;
  }

  const name = nameInput.value.trim();
  const item = itemInput.value.trim();
  const city = cityInput.value.trim();
  const quantity = Number(quantityInput.value);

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

  if (!button || button.disabled) return;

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

    // Refresh dashboard only after successful submission.
    await loadFromAPI();

    form.reset();

    if (config.type === "request") {
      const requestResult = result.request || {};

      const allocated = safeNumber(
        requestResult.allocatedQuantity
      );

      const pending = safeNumber(
        requestResult.pendingQuantity
      );

      let message;

      if (pending === 0 && allocated > 0) {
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

  setConnectionStatus(false);

  setMessage(
    "donationMessage",
    `Unable to connect to AWS: ${error.message}`,
    true
  );
});
