![NexoLumi CRM · 07Dev](cover.png)

[Português](README.md) · **English** &nbsp; / &nbsp; [Luís Felipe Carneiro](https://github.com/luisfecarneiro-dev/luisfecarneiro-dev/blob/main/README.en.md) · [07Dev](https://07devpagerp.com.br) · [Product](https://nexolumicrm.app.br)

# How do we know a message arrived?

I built NexoLumi to bring customer conversations, contacts and deals together. The inbox needs to distinguish a message stored by the CRM from one delivered to the recipient.

![The message queues. After a temporary failure the provider accepts a retry. Delivery is pending.](flow-en.gif)

[View still image](flow-en.png) · Illustration with synthetic data.

**My role:** product creator and primary full-stack developer, working on software architecture, implementation, integrations, troubleshooting, documentation and product evolution through 07Dev.

## Passing tests by area in the October report

![Passing tests by area in the October report](evidence-en.png)

The internal report dated 11 Oct 2026 recorded **6,324 passing local tests**, one skipped and one pending on the frontend. That candidate received a **NO-GO for Stable** pending CI, extended monitoring and pilot validation. These historical figures were not reproduced here.

[Source and method](docs/06-quality-and-release.md)

## How it works

### Who interacts with the CRM

C4-style context view. The team works in the CRM. External providers handle message transport and billing.

```mermaid
flowchart TD
  U["Sales team"] -->|Handles conversations| S["NexoLumi CRM"]
  S -->|Sends messages| P["WhatsApp"]
  P -->|Reports events| S
  S -->|Manages subscriptions| B["Stripe"]
  S -->|Requests assistance| I["Optional AI service"]
```

<details>
<summary><strong>From queue to delivery</strong></summary>

The CRM stores the send request before contacting the provider. Provider acceptance leaves delivery pending. This example uses a known temporary failure.

```mermaid
sequenceDiagram
  participant A as Application
  participant Q as Outbox
  participant W as Worker
  participant P as Provider
  A->>Q: Persist intent
  Q-->>A: Queued
  W->>Q: Claim job
  W->>P: Send
  alt Known temporary failure
    P-->>W: Unavailable
    W->>Q: Schedule bounded retry
  else Acceptance
    P-->>W: Accepted
    W->>Q: Record acceptance
    P-->>A: Later delivery event
  end
```

</details>

<details>
<summary><strong>How two workspaces stay separate</strong></summary>

The application checks identity and workspace permissions. PostgreSQL row policies add a second check. This view covers a regular user reading records.

```mermaid
flowchart TD
  A["Workspace A user"] --> B{"Workspace permission?"}
  B -->|No| C["Deny access"]
  B -->|Yes| D["Query with RLS"]
  D --> E["Allowed rows in A"]
  D -.-> F["Rows from B excluded"]
```

</details>

## Full engineering notes

<details>
<summary>Context, architecture, decisions and evidence</summary>

### Overview

**NexoLumi CRM** is an independently developed SaaS product for commercial operations and customer relationship management. Its engineering scope includes workspaces, contacts, deal pipelines, messaging inboxes, WhatsApp integrations, automation workflows, AI capabilities, subscription billing and a progressive web app.

**My role:** product creator and primary full-stack developer, working on software architecture, implementation, integrations, troubleshooting, documentation and product evolution through 07Dev.

**Status as of October 11, 2026:** the product has a deployed web application and is undergoing stable-release validation. A private release report records successful local quality checks and several production observations, but the **Stable release remains NO-GO** until outstanding CI, extended monitoring, and final real-world pilot criteria are met. This case study does not claim the product is defect-free.

### Engineering challenge

A business messaging product cannot assume that every external HTTP request succeeds exactly once. It must handle provider outages, duplicate deliveries, message synchronization, media processing, access control, recurring subscriptions, and strict boundaries between organizations. Reliability and traceability matter as much as the user interface.

### Technology overview

| Area | Technologies used |
| --- | --- |
| Web application | Next.js (App Router), React, TypeScript, Tailwind CSS |
| State and UI | Zustand, TanStack Query, Radix-based components, React Flow |
| Data and identity | PostgreSQL, Supabase, authentication, Row Level Security (RLS) |
| Services | Node.js, Fastify, Python/FastAPI |
| Messaging | WhatsApp Cloud API, Baileys integration, webhooks, asynchronous processing |
| Integrations | Stripe Billing and LLM APIs |
| Engineering quality | Vitest, pytest, static analysis, type checking, builds, contract tests |

This summarizes the documented architecture, rather than guaranteeing the exact runtime inventory at every point in time.

### High-level architecture

```mermaid
flowchart TD
    UI[Web application / PWA] --> API[API and application services]
    API --> DB[(PostgreSQL with access policies)]
    API --> BILL[Subscription provider]
    API --> OUT[(Durable message outbox)]
    PROVIDERS[Messaging providers] --> EVENTS[Inbound event verification]
    EVENTS --> DB
    EVENTS --> WORKER[Asynchronous processing]
    WORKER --> OUT
    OUT --> DISPATCH[Controlled dispatch and retries]
    DISPATCH --> PROVIDERS
    WORKER --> AI[AI processing where applicable]
```

*Conceptual diagram: intentionally excludes sensitive infrastructure specifics.*

### What I designed and investigated

- **Tenant isolation:** permission boundaries at application and database levels, with RLS and isolation-oriented checks.
- **Durable messaging:** asynchronous processing, outbox, retries and idempotency to avoid silent message loss during external provider failures.
- **Media semantics:** corrected a real issue where message/media type was not consistently persisted. Source-provided media classification was preserved rather than guessed from MIME alone.
- **Integration boundaries:** provider-specific contracts, webhook verification, authorization and error states.
- **Evidence-based delivery:** separate local test success from CI success, real-world verification, soak monitoring and a stable-release decision.

The [architecture decisions](docs/03-decisions.md) and [messaging reliability analysis](docs/04-messaging-reliability.md) explain the reasoning and trade-offs.

### Engineering evidence — with qualifications

The private quality report for the candidate assessed on **October 11, 2026** recorded:

- **6,324 passing tests** across frontend, messaging, gateway, contracts, observability and AI tests. One additional frontend test was skipped and one was marked todo.
- A composite local quality command completing with **exit code 0**, including static checks and a production frontend build.
- Selected provider and runtime observations, alongside explicit outstanding pilot and extended-monitoring requirements.
- **This is not a verified public CI green state or a Stable release approval.** The underlying logs and detailed evidence are private; numbers are reported from private release documentation and were not rerun in this public case-study repository.

Read [quality and release](docs/06-quality-and-release.md) for a careful distinction between implemented, tested, observed, and pending.

</details>

## Technical documentation

| Document | Focus |
| --- | --- |
| [Context and scope](docs/01-context.md) | Requirements and responsibility boundaries |
| [Architecture](docs/02-architecture.md) | Components, data flow and service boundaries |
| [Architecture decisions](docs/03-decisions.md) | Trade-offs and decision records |
| [Messaging reliability](docs/04-messaging-reliability.md) | Events, media, retries, idempotency |
| [Security and privacy](docs/05-security.md) | RLS, authentication, webhooks and data protection |
| [Quality and release](docs/06-quality-and-release.md) | Test evidence, qualifications and release gates |
| [Lessons learned](docs/07-lessons-learned.md) | Root causes, iteration and next steps |
| [Interview walkthrough](docs/08-recruiter-walkthrough.md) | Questions to discuss with a technical interviewer |

## Confidentiality boundary

No original product code, keys, tokens, user logs, customer records, database dumps, private service URLs or internal network topology are included. Any examples are **illustrative explanations**, not production implementation excerpts.

Independent in-memory demo with synthetic data. Run with Node.js 24.

```sh
node --test demo.test.mjs
```

---

**Luís Felipe Guimarães Isaías Carneiro** · [07Dev](https://07devpagerp.com.br) · [Authorship and use](NOTICE.md)

More case studies · [Capivara Lanches](https://github.com/luisfecarneiro-dev/capivara-commerce-engineering-case-study/blob/main/README.en.md) · [Take Burguer & João Gastrobar](https://github.com/luisfecarneiro-dev/take-joao-case-study/blob/main/README.en.md) · [Glamour Acessórios](https://github.com/luisfecarneiro-dev/glamour-acessorios-case-study/blob/main/README.en.md) · [Olhar Sem Barreiras](https://github.com/luisfecarneiro-dev/olhar-sem-barreiras-case-study/blob/main/README.en.md)
