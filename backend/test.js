
const { handler } = require("./index");

async function testAPI() {
  console.log("Testing WinterCare API...\n");

  // Test 1: GET
  const getResult = await handler({
    requestContext: { http: { method: "GET" } }
  });

  console.log("GET TEST:", getResult.statusCode);
  console.log(JSON.parse(getResult.body));

  // Test 2: Donation
  const donationResult = await handler({
    requestContext: { http: { method: "POST" } },
    body: JSON.stringify({
      type: "donation",
      name: "Bhanu",
      item: "Blanket",
      quantity: 5,
      city: "Prayagraj"
    })
  });

  console.log("\nDONATION TEST:", donationResult.statusCode);
  console.log(JSON.parse(donationResult.body));

  // Test 3: Request
  const requestResult = await handler({
    requestContext: { http: { method: "POST" } },
    body: JSON.stringify({
      type: "request",
      name: "Ravi",
      item: "Blanket",
      quantity: 3,
      city: "Prayagraj"
    })
  });

  console.log("\nREQUEST TEST:", requestResult.statusCode);
  console.log(JSON.parse(requestResult.body));

  // Test 4: Invalid quantity
  const invalidResult = await handler({
    requestContext: { http: { method: "POST" } },
    body: JSON.stringify({
      type: "donation",
      name: "Kiran",
      item: "Blanket",
      quantity: -2,
      city: "Prayagraj"
    })
  });

  console.log("\nINVALID TEST:", invalidResult.statusCode);
  console.log(JSON.parse(invalidResult.body));
}

testAPI().catch(console.error);
