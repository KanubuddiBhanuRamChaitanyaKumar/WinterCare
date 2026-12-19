const API_URL = (window.location.hostname === "localhost" ||
                 window.location.hostname === "127.0.0.1")
    ? "http://localhost:3002"
    : "https://wintercare-api.onrender.com";
    
let donations = [];
let requests = [];
let allocations = [];

const byId = (id) => document.getElementById(id);

function generateId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function sendToAPI(record) {
  const response = await fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(record)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to save this record.");
  return data;
}

async function loadFromAPI() {
  const response = await fetch(API_URL);
  if (!response.ok) throw new Error("The WinterCare API did not respond successfully.");
  const data = await response.json();
  const records = Array.isArray(data.records) ? data.records : [];
  donations = records.filter(r => r.type === "donation" && Number.isInteger(Number(r.quantity)) && Number(r.quantity) > 0);
  requests = records.filter(r => r.type === "request" && Number.isInteger(Number(r.quantity)) && Number(r.quantity) > 0);
  updateDashboard();
  byId("connectionStatus").textContent = "Connected · Live data";
}

function processRequests() {
  allocations = [];
  const remaining = Object.fromEntries(donations.map(d => [d.id || d.recordId, Number(d.quantity) || 0]));
  // Oldest requests are processed first; stock is matched by item and city.
  [...requests].sort((a,b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0)).forEach(request => {
    let needed = Number(request.quantity);
    const sources = [];
    donations.forEach(donation => {
      const id = donation.id || donation.recordId;
      const sameItem = String(donation.item).trim().toLowerCase() === String(request.item).trim().toLowerCase();
      const sameCity = String(donation.city).trim().toLowerCase() === String(request.city).trim().toLowerCase();
      if (sameItem && sameCity && remaining[id] > 0 && needed > 0) {
        const quantity = Math.min(remaining[id], needed);
        remaining[id] -= quantity;
        needed -= quantity;
        sources.push({ donor: donation.name, quantity });
      }
    });
    const allocated = Number(request.quantity) - needed;
    allocations.push({ request, allocated, pending: needed, sources,
      status: needed === 0 ? "Allocated" : allocated > 0 ? "Partially allocated" : "Pending" });
  });
  return remaining;
}

function makeElement(tag, className, content) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content !== undefined) el.textContent = content;
  return el;
}

function updateDashboard() {
  const remaining = processRequests();
  const totalDonated = donations.reduce((sum, d) => sum + Number(d.quantity), 0);
  const totalAllocated = allocations.reduce((sum, a) => sum + a.allocated, 0);
  const totalRemaining = Object.values(remaining).reduce((sum, n) => sum + n, 0);
  byId("donationCount").textContent = donations.length;
  byId("requestCount").textContent = requests.length;
  byId("allocatedCount").textContent = totalAllocated;
  byId("remainingCount").textContent = totalRemaining;

  const stockList = byId("stockList");
  stockList.replaceChildren();
  if (!donations.length) stockList.append(makeElement("div", "empty-state", "No donations yet. Be the first to share warmth."));
  donations.forEach(d => {
    const id = d.id || d.recordId;
    const row = makeElement("div", "data-row");
    const info = makeElement("div");
    info.append(makeElement("strong", "", `${d.item} · ${d.city}`));
    info.append(makeElement("small", "", `Donated by ${d.name}`));
    row.append(info, makeElement("span", "quantity-pill", `${remaining[id] || 0} / ${d.quantity} left`));
    stockList.append(row);
  });

  const results = byId("results");
  results.replaceChildren();
  if (!allocations.length) results.append(makeElement("div", "empty-state", "No requests yet. Matching results will appear here."));
  allocations.forEach(a => {
    const row = makeElement("div", "data-row");
    const info = makeElement("div");
    info.append(makeElement("strong", "", `${a.request.name} · ${a.request.item}`));
    const sourceText = a.sources.length ? a.sources.map(s => `${s.donor} (${s.quantity})`).join(", ") : `No matching stock in ${a.request.city}`;
    info.append(makeElement("small", "", `${a.request.city} · ${sourceText}${a.pending ? ` · ${a.pending} still needed` : ""}`));
    const statusClass = a.status === "Allocated" ? "status-allocated" : a.status === "Partially allocated" ? "status-partial" : "status-pending";
    row.append(info, makeElement("span", `status-pill ${statusClass}`, a.status));
    results.append(row);
  });
}

function setMessage(id, message, isError = false) {
  const el = byId(id);
  el.textContent = message;
  el.classList.toggle("error", isError);
}

async function submitRecord(event, config) {
  event.preventDefault();
  const form = event.currentTarget;
  const quantity = Number(byId(config.quantity).value);
  const name = byId(config.name).value.trim();
  const item = byId(config.item).value;
  const city = byId(config.city).value.trim();
  if (!name || !item || !city || !Number.isInteger(quantity) || quantity < 1) {
    setMessage(config.message, "Please enter a valid name, item, quantity and city.", true);
    return;
  }
  const button = form.querySelector("button[type='submit']");
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = "Submitting…";
  setMessage(config.message, "");
  try {
    await sendToAPI({ id: generateId(), type: config.type, name, item, quantity, city });
    await loadFromAPI();
    form.reset();
    setMessage(config.message, config.success);
  } catch (error) {
    console.error(error);
    setMessage(config.message, `${error.message} Check that the backend is running.`, true);
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

byId("donationForm").addEventListener("submit", event => submitRecord(event, {
  type: "donation", name: "donor", item: "item", quantity: "quantity", city: "city",
  message: "donationMessage", success: "Thank you! Your donation has been recorded."
}));
byId("requestForm").addEventListener("submit", event => submitRecord(event, {
  type: "request", name: "receiver", item: "needed", quantity: "requestQuantity", city: "requestCity",
  message: "requestMessage", success: "Your request has been recorded. We’ll match it with available stock."
}));

loadFromAPI().catch(error => {
  console.error(error);
  byId("connectionStatus").textContent = "API offline · Start backend";
  byId("connectionStatus").parentElement.style.color = "#b66a56";
  setMessage("donationMessage", "Connect the WinterCare backend to submit a donation.", true);
});
