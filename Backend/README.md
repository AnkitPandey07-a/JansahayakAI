# JanSahayak AI Backend

REST API for government-scheme discovery, citizen profiles, eligibility checks, grievances, and document-grounded assistance.

## Prerequisites

- Node.js 20.19 or newer
- npm
- MongoDB (local or Atlas)
- Redis for BullMQ-backed asynchronous ingestion
- Qdrant for vector retrieval
- An OpenAI API key for embeddings and generated answers

Redis, Qdrant, and OpenAI are external dependencies for full document ingestion and RAG. In development, ingestion can use a direct asynchronous fallback when Redis is unavailable, but embeddings and Qdrant still need to be reachable.

## Installation

```powershell
cd Server
npm install
Copy-Item .env.example .env
```

Set the environment values in `Server/.env`. Do not commit `.env`; it is ignored by git. Use long, independent values for both JWT secrets. Never use the example placeholders outside local setup.

To bootstrap the first admin account:

```text
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=<long-independent-password>
npm run seed
```

## Environment variables

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (default `8000`) |
| `NODE_ENV` | `development`, `test`, or `production` |
| `CORS_ORIGIN` | Comma-separated explicit browser origins |
| `MONGODB_URI` | Application MongoDB connection |
| `MONGODB_TEST_URI` | Dedicated test database URI; database name must contain `test` |
| `ACCESS_TOKEN_SECRET`, `ACCESS_TOKEN_EXPIRY` | Access JWT signing key and lifetime |
| `REFRESH_TOKEN_SECRET`, `REFRESH_TOKEN_EXPIRY` | Refresh JWT signing key and lifetime |
| `BCRYPT_SALT_ROUNDS` | Password hash cost (default `10`) |
| `REDIS_URL` | Redis connection for BullMQ |
| `QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_COLLECTION_NAME` | Qdrant endpoint, optional key, and collection |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | OpenAI chat completion configuration |
| `EMBEDDING_MODEL`, `EMBEDDING_DIMENSION` | Embedding model and vector size |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional media storage configuration |

`Server/.env.example` contains placeholders only.

## Local services

### MongoDB

Run MongoDB locally on `mongodb://127.0.0.1:27017/jansahayak`, or set `MONGODB_URI` to an Atlas connection string. Use a separate database named with `test` for tests; never point tests at a production database.

### Redis

Run Redis on `127.0.0.1:6379` or set `REDIS_URL`. BullMQ retries failed document jobs and uses exponential backoff. The development fallback is not a replacement for Redis in production.

### Qdrant

Run Qdrant locally with its HTTP API at `http://127.0.0.1:6333` or configure a hosted endpoint. The worker creates the configured collection using the embedding dimension and rejects an existing collection with a mismatched dimension; it does not delete or recreate existing collections.

## Run and test

```powershell
cd Server
npm run dev
```

The API listens on `http://localhost:8000` by default. `GET /health` reports MongoDB and Redis readiness. API documentation is served at `/api-docs`.

Test commands (all Vitest runs use one worker to limit memory use):

```powershell
cd Server
npm test
npm run test:unit
npm run test:flow
npm run test:ingestion
npm run test:phase2
```

The flow tests require explicit opt-in and a dedicated test database:

```powershell
$env:RUN_INTEGRATION_TESTS = "true"
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/jansahayak_test"
npm run test:flow
```

The current ingestion integration test uses MongoDB, OpenAI, and Qdrant. It is skipped unless both integration flags are explicitly enabled and a test database URI is configured:

```powershell
$env:RUN_INTEGRATION_TESTS = "true"
$env:RUN_EXTERNAL_INTEGRATION_TESTS = "true"
$env:MONGODB_TEST_URI = "mongodb://127.0.0.1:27017/jansahayak_test"
$env:QDRANT_TEST_URL = "http://127.0.0.1:6333"
$env:OPENAI_TEST_API_KEY = "use_a_disposable_test_key"
npm run test:ingestion
```

Only run the external integration suite with disposable test credentials and services. Most tests should mock paid or remote dependencies.

## API endpoints

Base path: `/api/v1`. Protected routes require `Authorization: Bearer <access-token>`; login/register/refresh also set an HTTP-only refresh-token cookie.

| Method and path | Access | Purpose |
|---|---|---|
| `POST /auth/register` | Public | Register a citizen |
| `POST /auth/login` | Public | Authenticate |
| `POST /auth/refresh` | Refresh cookie | Rotate refresh token and issue an access token |
| `POST /auth/logout` | Authenticated | Revoke refresh token |
| `GET /auth/current-user` | Authenticated | Current user |
| `GET`, `PUT /user/profile` | Authenticated | Read/update citizen profile |
| `GET /schemes`, `GET /schemes/search`, `GET /schemes/:id` | Public | Browse active, approved schemes |
| `GET /schemes/admin/all`, `GET /schemes/admin/:id` | Admin | List and load schemes, including unpublished schemes |
| `POST`, `PATCH /schemes/:id`, `DELETE /schemes/:id` | Admin | Scheme CRUD (delete is soft-delete) |
| `PATCH /schemes/:id/review`, `PATCH /schemes/:id/approval` | Admin | Review eligibility rules and publish/reject a scheme |
| `GET /eligibility/:schemeId`, `GET /eligibility/my-schemes` | Authenticated | Deterministic profile-based eligibility; recommendations require at least two distinct matches and no known mismatch |
| `POST /eligibility/recalculate` | Authenticated | Recalculate persisted multi-scheme eligibility reports |
| `GET /user/documents`, `GET /user/documents/:id` | Authenticated | List or inspect the citizen's own persistent documents |
| `POST /user/documents/upload` | Authenticated | Upload and process a persistent PDF document |
| `PATCH /user/extracted-facts` | Authenticated | Correct extracted facts and trigger recalculation |
| `POST /grievance`, `GET /grievance/my`, `GET /grievance/:id` | Authenticated | Submit and view owned grievances |
| `GET /grievance/admin/all`, `PATCH /grievance/admin/:id` | Admin | Review/update grievances |
| `POST /ai/ask`, `POST /ai/chat`, `POST /ai/agent` | Authenticated | RAG and scheme assistance |
| `POST /ai/chat/pdf` | Authenticated | Ask about an attached PDF using locally extracted text |
| `/ai/documents/*` | Admin, except owned status polling | Upload, inspect, re-index, and delete scheme PDFs |

The complete route descriptions are available in Swagger UI at `/api-docs`.

## PDF ingestion and RAG workflow

1. An admin uploads a PDF with multipart field `document` and a valid `schemeId` to `POST /api/v1/ai/documents/upload`. Files are limited to 10 MiB and checked for a PDF signature.
2. The API records metadata and queues background work. Duplicate content for the same scheme is rejected.
3. The worker extracts/cleans text, marks image-only or near-empty PDFs `ocr_required`, splits usable text into overlapping section-aware chunks, and stores them in MongoDB.
4. It generates embeddings, verifies the configured Qdrant collection dimension, then upserts deterministic per-document chunk vectors with document, scheme, section, and text payloads.
5. Poll `GET /api/v1/ai/documents/:id/status`; re-indexing and deletion replace/remove the associated vectors and chunks.
6. When an admin approves a reviewed scheme, its public scheme details and eligibility rules are embedded and indexed in Qdrant. Authenticated citizens can retrieve from those scheme records and from completed PDFs attached to active, approved schemes.
7. `GET /api/v1/eligibility/my-schemes` uses deterministic profile criteria to exclude schemes with known mismatches, then uses RAG retrieval over those candidate schemes to rank equally matched recommendations. RAG provides scheme context; it does not decide eligibility.

Citizen scheme listings require an active, approved, non-deleted scheme; a PDF is not required to publish a scheme or retrieve its indexed scheme details. Existing published schemes can be indexed with `npm run reindex:schemes` from `Server/`. An active status or completed upload alone does not publish a scheme, and RAG excludes scheme records and documents until their scheme is approved.

For a PDF attached in chat, send multipart fields `document` and `message` to `POST /api/v1/ai/chat/pdf`. The endpoint extracts text locally, sends up to eight selected passages to the configured Groq model for a grounded answer, returns page references, and deletes its temporary upload. It does not persist or index citizen PDFs in MongoDB/Qdrant. Scanned PDFs return `ocrRequired: true`; OCR is not implemented. The admin-only `/ai/documents/upload` endpoint remains reserved for indexing official scheme PDFs.

Eligibility calculations remain deterministic and separate from generated explanations. Missing profile details produce an `insufficient_information` result rather than an eligibility match. `data.schemes` and `data.recommendedSchemes` contain only published schemes with at least two distinct matched profile criteria and no failed criterion; `data.allSchemes` retains the full public eligibility result set. `totalEvaluated`, `totalRecommended`, and `totalProfileRequired` are separate counters. If none qualify, `recommendationMessage` provides the empty-state copy. No frontend source is included in this repository.

## Troubleshooting

- **MongoDB connection failure:** check `MONGODB_URI`, Atlas network access, and database credentials.
- **Redis refused:** start Redis or correct `REDIS_URL`. Development may fall back to in-process ingestion; production should use Redis.
- **Qdrant unavailable or dimension mismatch:** verify the URL/key and ensure the collection was created for the configured embedding dimension. Do not manually change collection dimensions while data is in use.
- **Embedding/answer generation unavailable:** verify `OPENAI_API_KEY`, model names, network access, and billing. The API does not fabricate an LLM answer when the provider is unavailable.
- **CORS rejection:** add the frontend's exact origin to `CORS_ORIGIN`, separated by commas. Wildcard origins are not accepted with credentialed requests.
- **`ocr_required`:** the PDF has no usable embedded text; OCR is not implemented.
- **Tests skipped:** integration tests need explicit opt-in and `MONGODB_TEST_URI` pointing to a database whose name contains `test`. Never use the production URI for tests.
