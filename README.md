# ❄️ WinterCare
### Spreading warmth. Strengthening communities.

WinterCare is an AWS-powered winter donation and assistance platform that connects people who can donate winter essentials with people who need them.

The platform helps communities donate blankets, sweaters, and jackets while transparently tracking available stock, requests, and allocations.

## 🌐 Live Demo

[Open WinterCare Website](https://kanubuddibhanuramchaitanyakumar.github.io/WinterCare/)

## 💡 Problem Statement

During winter, many people lack essential warm clothing and blankets, while others have unused winter essentials they could donate.

WinterCare aims to bridge this gap through a simple digital platform that makes donations, requests, and distribution easier to track.

## ✨ Key Features

- **Donate Winter Essentials:** Submit donations of blankets, sweaters, and jackets.
- **Request Support:** People can request winter essentials in their city.
- **Automatic Matching:** Matches donations and requests by item and city.
- **FIFO Prioritisation:** Older pending requests are prioritised.
- **Partial Allocation:** Supports partial fulfilment when available stock is insufficient.
- **Live Dashboard:** Tracks donations, requests, allocated items, and available stock.
- **Transparent Tracking:** Shows allocation progress and remaining quantities.
- **Input Validation:** Rejects invalid item types and quantities.

## ⚙️ How It Works

1. A donor submits an item, quantity, name, and city.
2. A receiver submits a request for an item in their city.
3. The backend checks available donations matching the requested item and city.
4. Older pending requests are prioritised.
5. Available quantities are allocated automatically.
6. Partial requests remain pending until additional donations arrive.
7. The dashboard retrieves and displays the latest records.

## 🏗️ AWS Architecture

**Frontend:** HTML, CSS, JavaScript hosted using GitHub Pages.

**Backend:** Amazon API Gateway receives frontend API requests.

**Compute:** AWS Lambda validates records and performs donation allocation.

**Database:** Amazon DynamoDB stores donations, requests, and allocation records.

### Architecture Flow

```text
       Donors and Receivers
                |
                v
       WinterCare Frontend
         (GitHub Pages)
                |
                v
        Amazon API Gateway
                |
                v
          AWS Lambda
       (Validation and
      Allocation Logic)
                |
                v
         Amazon DynamoDB
       (WinterCareRecords)
                |
                v
        Live Dashboard
```

## 🧠 Allocation Logic

WinterCare uses transparent, rule-based matching:

- Item type must match.
- City must match.
- Older pending requests receive priority.
- Available stock is allocated up to the requested quantity.
- Remaining quantities are tracked for future allocation.

The matching process is deterministic and explainable; it does not claim to use AI.

## 🧪 Demonstration

The live dashboard currently contains sample demonstration records to illustrate the complete workflow.

These records demonstrate:
- Donation submission
- Request submission
- Automatic allocation
- Partial allocation handling
- Remaining stock calculation
- Fulfilment tracking

Sample records are not verified real-world donations or community impact.

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Hosting | GitHub Pages |
| API | Amazon API Gateway |
| Backend | AWS Lambda |
| Database | Amazon DynamoDB |
| Runtime | Node.js |

## 🚀 Future Improvements

- Secure donor and receiver authentication.
- Verified NGO and volunteer accounts.
- Location-aware donation discovery.
- Notifications for pending requests.
- Administrative monitoring and reporting.
- Improved scalability and access controls.

## 🔒 Current Limitations

WinterCare is a hackathon prototype. It currently does not provide user authentication, production-grade abuse protection, or verified real-world delivery confirmation.

## ❤️ Our Vision

A warmer winter should not depend on someone having more. It should depend on communities sharing what they can.

**WinterCare — Share warmth. Strengthen community.**