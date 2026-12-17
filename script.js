
// Load saved information
function loadData(key) {
    try {
        const data = JSON.parse(localStorage.getItem(key));
        return Array.isArray(data) ? data : [];
    } catch {
        return [];
    }
}

let donations = loadData("donations");
let requests = loadData("requests").filter(function(r) {
    return Number.isInteger(Number(r.quantity)) &&
           Number(r.quantity) > 0;
});
localStorage.setItem("requests", JSON.stringify(requests));

let allocations = [];


// Save information
function saveData() {
    localStorage.setItem("donations", JSON.stringify(donations));
    localStorage.setItem("requests", JSON.stringify(requests));
    localStorage.setItem("allocations", JSON.stringify(allocations));
}


// Generate unique IDs
function generateId() {
    return Date.now() + Math.random();
}


// Donation form
document.getElementById("donationForm")
.addEventListener("submit", function(event) {

    event.preventDefault();

    const quantity = Number(
        document.getElementById("quantity").value
    );

    if (quantity <= 0 || !Number.isInteger(quantity)) {
        alert("Please enter a valid donation quantity.");
        return;
    }

    const donation = {
        id: generateId(),
        name: document.getElementById("donor").value.trim(),
        item: document.getElementById("item").value,
        quantity: quantity,
        city: document.getElementById("city").value.trim()
    };

    donations.push(donation);

    processRequests();
    saveData();
    updateDashboard();

    this.reset();

    alert("Donation saved successfully!");
});


// Request form
document.getElementById("requestForm")
.addEventListener("submit", function(event) {

    event.preventDefault();

    const quantity = Number(
        document.getElementById("requestQuantity").value
    );

    if (quantity <= 0 || !Number.isInteger(quantity)) {
        alert("Please enter a valid request quantity.");
        return;
    }

    const request = {
        id: generateId(),
        name: document.getElementById("receiver").value.trim(),
        item: document.getElementById("needed").value,
        quantity: quantity,
        city: document.getElementById("requestCity").value.trim()
    };

    requests.push(request);

    processRequests();
    saveData();
    updateDashboard();

    this.reset();

    alert("Request submitted successfully!");
});


// Smart allocation engine
function processRequests() {

    allocations = [];

    // Initially, all donation stock is available
    let remaining = {};

    donations.forEach(function(donation) {
        remaining[donation.id] = Number(donation.quantity) || 0;
    });

    // Process requests one by one
    requests.forEach(function(request) {

        const match = donations.find(function(donation) {

            return (
                donation.item.toLowerCase() === request.item.toLowerCase() &&
                donation.city.trim().toLowerCase() ===
                    request.city.trim().toLowerCase() &&
                remaining[donation.id] >= request.quantity
            );
        });

        if (match) {

            // Allocate the complete requested quantity
            remaining[match.id] -= request.quantity;

            allocations.push({
                requestId: request.id,
                donationId: match.id,
                quantity: request.quantity,
                status: "Allocated"
            });

        } else {

            allocations.push({
                requestId: request.id,
                donationId: null,
                quantity: 0,
                status: "Pending"
            });

        }

    });

    // Save the allocation result
    localStorage.setItem(
        "allocations",
        JSON.stringify(allocations)
    );

    return remaining;
}


// Create safe text elements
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

    // Calculate current allocation
    const remaining = processRequests();

    // Calculate total quantities
    const totalDonated = donations.reduce(
        (sum, d) => sum + Number(d.quantity), 0
    );

    const totalAllocated = allocations.reduce(
        (sum, a) => sum + a.quantity, 0
    );

    const totalPending = requests.filter(
        r => !allocations.find(
            a => a.requestId === r.id && a.status === "Allocated"
        )
    ).length;

    // Dashboard summary
    addText(results, "h3", "Community Stock Summary");

    addText(results, "p", "Total donated: " + totalDonated);
    addText(results, "p", "Total allocated: " + totalAllocated);
    addText(results, "p", "Remaining stock: " +
        (totalDonated - totalAllocated));
    addText(results, "p", "Pending requests: " + totalPending);

    // Available donations
    addText(results, "h3", "Available Donations");

    donations.forEach(function(donation) {

        const available = remaining[donation.id];

        addText(
            results,
            "p",
            donation.item + " in " + donation.city +
            " | Donated: " + donation.quantity +
            " | Remaining: " + available
        );

    });

    // Matching results
    addText(results, "h3", "Smart Allocation Results");

    requests.forEach(function(request) {

        const allocation = allocations.find(
            a => a.requestId === request.id
        );

        if (allocation && allocation.status === "Allocated") {

            addText(
                results,
                "p",
                "Allocated: " + request.name +
                " received " + allocation.quantity +
                " " + request.item + " in " + request.city
            );

        } else {

            addText(
                results,
                "p",
                "Pending: " + request.name +
                " needs " + request.quantity +
                " " + request.item + " in " + request.city
            );

        }

    });

}


// Display dashboard when page loads
processRequests();
updateDashboard();
