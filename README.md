# WinterCare ❄️
### Smart Winter Donation & Assistance Platform

**Spread Warmth. Share Happiness. Help Someone Stay Warm This Winter.**

WinterCare is a web-based donation and assistance platform designed to connect people who have extra winter essentials with people who need them. It helps coordinate donations, assistance requests, and smart allocation of winter essentials such as blankets, sweaters, and jackets.

## 🌟 Problem Statement

During winter, many people struggle to access basic winter essentials. At the same time, individuals and communities are willing to donate blankets and warm clothing, but there is often no simple way to connect available donations with people who need them.

WinterCare aims to bridge this gap through a simple digital platform.

## 💡 Our Solution

WinterCare provides a centralized platform where:
- Donors can submit winter-essential donations.
- People in need can request winter essentials.
- The system matches donations and requests based on item type and city.
- A dashboard displays donation, request, and allocation statistics.
- Remaining quantities can be tracked after allocation.

## ✨ Key Features

### 1. Donation Management
Users can submit donations by providing their name, item type, quantity, and city.

### 2. Assistance Requests
People can request essential winter items such as blankets, sweaters, and jackets.

### 3. Smart Allocation
The allocation logic matches donations and requests using item type and city. It can combine available quantities from multiple donations to fulfill a request.

### 4. Dashboard
Displays donation counts, request counts, total donated quantities, allocated quantities, and remaining quantities.

### 5. Backend API
A Node.js backend handles donation and request records through HTTP API endpoints.

## 🛠️ Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js |
| API | HTTP REST API |
| Local Data Storage | JSON |
| Backend Hosting | Render |
| Frontend Hosting | GitHub Pages |
| Cloud Architecture Prepared | AWS SAM |
| Planned AWS Services | AWS Lambda, Amazon API Gateway, Amazon DynamoDB |

## ☁️ AWS Architecture

WinterCare includes an AWS Serverless Application Model (SAM) template to define a cloud-native backend architecture.

The prepared architecture consists of:

1. **Amazon API Gateway** – HTTP endpoints for application requests.
2. **AWS Lambda** – Serverless Node.js backend processing.
3. **Amazon DynamoDB** – Database for storing donation and assistance records.

The SAM template and Lambda handler have been prepared and locally validated. AWS deployment is not yet completed.

## 🏗️ Project Architecture

```text
             Users
               |
               v
       WinterCare Frontend
        (HTML, CSS, JS)
               |
               v
          Backend API
           (Node.js)
               |
               v
        Donation & Request
             Records
               |
               v
         Smart Allocation
               |
               v
           Dashboard


   Prepared AWS Serverless Architecture

          API Gateway
               |
               v
          AWS Lambda
               |
               v
          DynamoDB
```

## 🚀 Run Locally

### Prerequisites
- Node.js
- Git
- Visual Studio Code

### 1. Clone the repository

```bash
git clone https://github.com/KanubuddiBhanuRamChaitanyaKumar/WinterCare.git
```

### 2. Open the project

```bash
cd WinterCare
```

### 3. Install backend dependencies

```bash
cd backend
npm install
```

### 4. Start the backend

```bash
npm start
```

### 5. Open the frontend

Open `index.html` using VS Code Live Server.

## 🌐 Live Project

**Frontend:**  
https://kanubuddibhanuramchaitanyakumar.github.io/WinterCare/

**Backend API:**  
https://wintercare-api.onrender.com

## 🔮 Future Improvements

- Complete AWS Lambda and DynamoDB deployment.
- Add secure user authentication.
- Introduce location-based assistance discovery.
- Add donor and volunteer coordination.
- Improve analytics and impact tracking.
- Add notifications for donation and request updates.

## ❤️ Impact

WinterCare aims to make winter donation and assistance more organized, transparent, and accessible by connecting available resources with people who need them.

**A small donation can make a big difference. Let's spread warmth together!**

---

Built with ❤️ for Winter Hacks 2026.
