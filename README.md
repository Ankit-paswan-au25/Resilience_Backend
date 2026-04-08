# 🚀 Resilient Webhook Dispatcher (System Resilience Challenge)

## 🧠 Overview

This project implements a **fault-tolerant webhook delivery system** designed with a **failure-first mindset**.

It guarantees **At-Least-Once Delivery** even when:

* downstream systems are unreliable
* network failures occur
* the service crashes during processing

---

## 🏗️ Architecture

```
Client → API → MySQL → Redis Queue → Worker → Webhook Receiver
```

### Flow:

1. Client sends event via `POST /events`
2. Event is persisted in **MySQL** (source of truth)
3. Job is pushed to **Redis (BullMQ) queue**
4. Worker consumes job and attempts webhook delivery
5. On failure → retries with exponential backoff
6. On max failure → moved to **Dead Letter Queue (DLQ)**

---

## ⚙️ Tech Stack

* Node.js (Express)
* TypeScript
* MySQL (Prisma ORM)
* Redis (BullMQ)
* Docker + Docker Compose
* Jest (Unit Testing)

---

## 🔥 Key Features

### ✅ At-Least-Once Delivery

* Events are never lost
* Retries ensure delivery attempts until success or DLQ

---

### 🔁 Exponential Backoff Retry

Retry pattern:

```
2s → 4s → 8s → 16s → ...
```

Prevents thundering herd problem.

---

### 💥 Crash Recovery

* Jobs are persisted in Redis
* Event state stored in MySQL
* Worker resumes processing after restart

---

### ⚠️ Fault Tolerance

Handles:

* HTTP 500 errors
* timeouts
* service unavailability

---

### 📦 Dead Letter Queue (DLQ)

* After max retries, events are moved to DLQ
* Prevents infinite retries

---

### 🔐 Security (HMAC Signature)

* Each webhook request includes HMAC SHA256 signature
* Receiver verifies authenticity

---

### 📊 Structured Logging

Logs include:

* eventId
* attempt number
* retry delay
* failure reason
* success status

Example:

```
Attempt 2 failed. Retrying in 4s...
```

---

## 🧪 Mock Receiver (Chaos Simulation)

Simulates real-world failures:

* 70% failure rate
* random delays
* timeouts

---

## 🐳 Running the Project

### Start all services:

```
docker-compose up --build
```

---

## 📡 API Usage

### Create Event:

```
POST /events
```

### Example:

```
curl -X POST http://localhost:3000/events \
-H "Content-Type: application/json" \
-d '{
  "payload": { "amount": 100 },
  "targetUrl": "http://mock-receiver:4001/webhook"
}'
```

---

## 🧪 Testing Scenarios

### 1. Retry Behavior

* Observe exponential retry delays in logs

### 2. Failure Handling

* Mock receiver returns 500 / timeout

### 3. Crash Recovery

```
docker stop worker
docker start worker
```

→ Job resumes automatically

---

## 🎯 Design Principles

* Failure-first engineering
* Loose coupling via queue
* Idempotent event handling
* Resilient distributed system design

---

## 💣 Key Insight

> "This system is designed to work reliably when everything goes wrong, not just when everything goes right."

---

## 📁 Deliverables

* Dockerized system (one command setup)
* Resilient webhook dispatcher
* Chaos-tested mock receiver
* Unit + integration tests

---

## 🚀 Conclusion

This implementation demonstrates **production-grade resilience patterns**, including:

* retry strategies
* fault isolation
* crash recovery
* distributed system thinking

---

🔥 Built with a focus on reliability, scalability, and real-world failure scenarios.
