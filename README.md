# OrbitCRM 🚀

**A modern, scalable, and multi-tenant Customer Relationship Management (CRM) platform built for enterprise needs.**

OrbitCRM is a comprehensive, full-stack monorepo application designed to manage complex business relationships, sales pipelines, and team workflows. Built with a focus on security, performance, and developer experience, it features robust multi-tenancy, fine-grained Role-Based Access Control (RBAC), and a highly modular architecture.

![Tech Stack](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white) ![Tech Stack](https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white) ![Tech Stack](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white) ![Tech Stack](https://img.shields.io/badge/PostgreSQL-336791?style=for-the-badge&logo=postgresql&logoColor=white)

## ✨ Key Features

### 🏢 Multi-Tenancy & Security
- **Workspace Isolation:** Strict data isolation between tenants using row-level security and scoped queries.
- **Role-Based Access Control (RBAC):** Granular permissions system with role ceilings and custom authorization guards.
- **Audit Logging:** Comprehensive tracking of all user actions and system changes for compliance and security.
- **Secure Authentication:** JWT-based auth with secure session management and token ciphering.

### 📈 Core CRM Modules
- **Lead & Deal Management:** Track leads through customizable sales pipelines.
- **Contact & Company Management:** Unified view of all business relationships with custom fields.
- **Task & Activity Tracking:** Schedule tasks, log activities, and manage team workflows.
- **Advanced Search & Deduplication:** Intelligent search across entities with built-in duplicate detection.
- **Data Import & Integrations:** Seamless data onboarding and third-party API integrations.

### 📊 Analytics & Reporting
- **Live Dashboards:** Real-time pipeline overviews and recent activity feeds.
- **Custom Reports:** Generate detailed insights on team performance and sales metrics.

## 🛠️ Tech Stack

- **Frontend:** Next.js (App Router), React, TypeScript, Tailwind CSS
- **Backend:** NestJS, Node.js, TypeScript
- **Database & ORM:** PostgreSQL, Prisma ORM
- **Caching & Rate Limiting:** Redis
- **Architecture:** Monorepo (Shared contracts, validation, and database packages)
- **Documentation:** Markdown-based ADRs (Architecture Decision Records) and comprehensive product specs

## 📁 Monorepo Architecture

The project is structured as a monorepo to ensure strict type safety and code reuse across the frontend and backend.

```text
orbitcrm/
├── apps/
│   ├── api/          # NestJS Backend (REST API, Auth, Business Logic)
│   └── web/          # Next.js Frontend (UI, Dashboards, Forms)
├── packages/
│   ├── contracts/    # Shared TypeScript interfaces and DTOs
│   ├── database/     # Prisma schema, migrations, and DB clients
│   └── validation/   # Shared Zod/validation schemas
└── docs/             # Product specs, architecture, and engineering standards
