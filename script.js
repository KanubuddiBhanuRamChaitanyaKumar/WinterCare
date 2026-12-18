
const API_URL = "https://wintercare-api.onrender.com";
let donations = [];
let requests = [];
let allocations = [];

// Generate unique ID
function generateId() {
    return Date.now().toString() + Math.random().toString(36).slice(2);
}

// API: Save a record
async function sendToAPI(record) {
    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(record)
    });

    if (!response.ok) {
        throw new Error("Unable to save data to server.");
    }

    return response.json();
}

// API: Load all records
async function loadFromAPI() {
    const response = await fetch(API_URL);

    if (!response.ok) {
        throw new Error("Unable to load data from server.");
    }

    const data = await response.json();

    const records = Array.isArray(data.records)
        ? data.records
        : [];

    donations = records.filter(record => record.type === "donation");
    requests = records.filter(record => record.type === "request");

    donations = donations.filter(d =>
        Number.isInteger(Number(d.quantity)) &&
        Number(d.quantity) > 0
    );

    requests = requests.filter(r =>
        Number.isInteger(Number(r.quantity)) &&
        Number(r.quantity) > 0
    );

    processRequests();
    updateDashboard();
}

// Smart allocation engine
// Combines multiple donations to fulfil one request
function processRequests() {
    allocations = [];

    const remaining = {};

    donations.forEach(donation => {
        remaining[donation.id] = Number(donation.quantity) || 0;
    });

    // Older requests get priority
    requests.forEach(request => {
        let needed = Number(request.quantity);
        const matchedDonations = [];

        donations.forEach(donation => {
            const sameItem =
                String(donation.item).trim().toLowerCase() ===
                String(request.item).trim().toLowerCase();

            const sameCity =
                String(donation.city).trim().toLowerCase() ===
                String(request.city).trim().toLowerCase();

            if (
                sameItem &&
                sameCity &&
                remaining[donation.id] > 0 &&
                needed > 0
            ) {
                const allocated = Math.min(
                    remaining[donation.id],
                    needed
                );

                remaining[donation.id] -= allocated;
                needed -= allocated;

                matchedDonations.push({
                    donationId: donation.id,
                    quantity: allocated
                });
            }
        });

        const allocatedQuantity =
            Number(request.quantity) - needed;

        let status = "Pending";

        if (needed === 0) {
            status = "Allocated";
        } else if (allocatedQuantity > 0) {
            status = "Partially Allocated";
        }

        allocations.push({
            requestId: request.id,
            donationId: matchedDonations.map(d => d.donationId),
            sources: matchedDonations,
            quantity: allocatedQuantity,
            pendingQuantity: needed,
            status: status
        });
    });

    return remaining;
}

// Safely add text to dashboard
function addText(parent, tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.appendChild(element);
}

// Update dashboard
function updateDashboard() {
    document.getElementById("donationCount").textContent =
        donations.length;

    document.getElementById("requestCount").textContent =
        requests.length;

    const results = document.getElementById("results");
    results.innerHTML = "";

    const remaining = processRequests();

    const totalDonated = donations.reduce(
        (sum, donation) => sum + Number(donation.quantity),
        0
    );

    const totalAllocated = allocations.reduce(
        (sum, allocation) => sum + allocation.quantity,
        0
    );

    const totalPendingQuantity = allocations.reduce(
        (sum, allocation) => sum + allocation.pendingQuantity,
        0
    );

    const pendingRequests = allocations.filter(
        allocation => allocation.pendingQuantity > 0
    ).length;

    // Community summary
    addText(results, "h3", "Community Stock Summary");

    addText(results, "p", "Total donated: " + totalDonated);
    addText(results, "p", "Total allocated: " + totalAllocated);
    addText(
        results,
        "p",
        "Remaining stock: " + (totalDonated - totalAllocated)
    );
    addText(
        results,
        "p",
        "Pending requests: " + pendingRequests
    );
    addText(
        results,
        "p",
        "Items still needed: " + totalPendingQuantity
    );

    // Available donations
    addText(results, "h3", "Available Donations");

    if (donations.length === 0) {
        addText(results, "p", "No donations yet.");
    }

    donations.forEach(donation => {
        addText(
            results,
            "p",
            donation.item + " in " + donation.city +
            " | Donated: " + donation.quantity +
            " | Remaining: " + (remaining[donation.id] || 0)
        );
    });

    // Allocation results
    addText(results, "h3", "Smart Allocation Results");

    if (requests.length === 0) {
        addText(results, "p", "No requests yet.");
    }

    requests.forEach(request => {
        const allocation = allocations.find(
            a => a.requestId === request.id
        );

        if (!allocation) return;

        if (allocation.status === "Allocated") {
            addText(
                results,
                "p",
                "✅ Allocated: " + request.name +
                " received " + allocation.quantity +
                " " + request.item + " in " + request.city
            );
        } else if (allocation.status === "Partially Allocated") {
            addText(
                results,
                "p",
                "🟡 Partially allocated: " + request.name +
                " received " + allocation.quantity +
                " " + request.item +
                ". Still needed: " + allocation.pendingQuantity
            );
        } else {
            addText(
                results,
                "p",
                "⏳ Pending: " + request.name +
                " needs " + request.quantity +
                " " + request.item + " in " + request.city
            );
        }
    });
}

// Donation form
document.getElementById("donationForm")
    .addEventListener("submit", async function(event) {

        event.preventDefault();

        const quantity = Number(
            document.getElementById("quantity").value
        );

        const name = document.getElementById("donor").value.trim();
        const item = document.getElementById("item").value;
        const city = document.getElementById("city").value.trim();

        if (!name || !item || !city ||
            !Number.isInteger(quantity) || quantity <= 0) {
            alert("Please enter valid donation details.");
            return;
        }

        const donation = {
            id: generateId(),
            type: "donation",
            name: name,
            item: item,
            quantity: quantity,
            city: city
        };

        try {
            await sendToAPI(donation);
            await loadFromAPI();

            this.reset();
            alert("Donation saved successfully!");
        } catch (error) {
            console.error(error);
            alert("Could not save donation. Check whether the backend is running.");
        }
    });

// Request form
document.getElementById("requestForm")
    .addEventListener("submit", async function(event) {

        event.preventDefault();

        const quantity = Number(
            document.getElementById("requestQuantity").value
        );

        const name = document.getElementById("receiver").value.trim();
        const item = document.getElementById("needed").value;
        const city = document.getElementById("requestCity").value.trim();

        if (!name || !item || !city ||
            !Number.isInteger(quantity) || quantity <= 0) {
            alert("Please enter valid request details.");
            return;
        }

        const request = {
            id: generateId(),
            type: "request",
            name: name,
            item: item,
            quantity: quantity,
            city: city
        };

        try {
            await sendToAPI(request);
            await loadFromAPI();

            this.reset();
            alert("Request submitted successfully!");
        } catch (error) {
            console.error(error);
            alert("Could not submit request. Check whether the backend is running.");
        }
    });

// Start application
document.addEventListener("DOMContentLoaded", function() {
    loadFromAPI().catch(error => {
        console.error(error);
        alert("WinterCare API is not running. Start the backend first.");
    });
});
