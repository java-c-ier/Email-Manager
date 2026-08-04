# Email Manager

A multi-mailbox email reader supporting **Azure (Microsoft 365)** and **Gmail (IMAP)** accounts. Built with Spring Boot (backend) and React + Vite (frontend).

---

## Features

- Multi-provider mailbox support — Azure (Microsoft Graph) and Gmail (IMAP)
- Role-based access — Admin configures mailboxes and grants User access
- Read / mark-unread with live dot sync
- From / To / CC display in email reader
- Inline image rendering for HTML emails
- Admin panel — Mailbox config, User management, Access control, Error logs
- Toast notifications for credential errors (role-aware message)
- IMAP connection pooling for Gmail (cached `Store` with auto-reconnect)
- MS Graph token auto-refresh on 401

---

## Tech Stack

| Layer        | Technology                                                    |
|--------------|---------------------------------------------------------------|
| Backend      | Spring Boot 3, Spring Security 6 (JWT), Spring Data JPA       |
| Database     | MySQL 8                                                       |
| Cache        | Caffeine (MS Graph tokens, 55-min TTL)                        |
| Mail — Azure | Microsoft Graph API (OAuth2 client credentials)               |
| Mail — Gmail | Jakarta Mail (IMAP over SSL, connection pool)                 |
| Frontend     | React 18, TypeScript, Vite, Tailwind CSS, MUI, TanStack Query |

---

## Project Structure

```
email-manager/
├── backend/                  # Spring Boot application
│   └── src/main/java/com/emailmanager/
│       ├── config/           # Security, cache, JPA audit, CORS, data initializer
│       ├── controller/       # Auth, admin, mailbox email controllers
│       ├── dto/              # Request / response DTOs
│       ├── entity/           # JPA entities (User, MailboxConfig, MailboxUserAccess, …)
│       ├── exception/        # GlobalExceptionHandler, AppException
│       ├── repository/       # Spring Data repositories
│       ├── security/         # JWT filter, UserDetailsServiceImpl, JwtService
│       └── service/          # MailboxEmailService, GmailEmailService, UserService, …
├── frontend/                 # React + Vite SPA
│   └── src/
│       ├── api/              # Axios client + API functions
│       ├── components/       # Layout, Email, Admin, UI components
│       ├── pages/            # InboxPage, AdminPage, LoginPage
│       ├── store/            # Zustand stores (auth, toast)
│       └── types/            # TypeScript interfaces
├── start.sh                  # Start both services together
├── backend.log               # Backend runtime log (git-ignored)
└── frontend.log              # Frontend runtime log (git-ignored)
```

---

## Getting Started

### Prerequisites

- JDK 21+, Maven 3.9+
- Node 18+, Yarn
- MySQL 8 (running locally or remote)

### 1. Database

```sql
CREATE DATABASE email_manager;
```

### 2. Backend config

Edit `backend/src/main/resources/application.properties`:

```properties
spring.datasource.url=jdbc:mysql://localhost:3306/email_manager?useSSL=false&serverTimezone=UTC&allowPublicKeyRetrieval=true
spring.datasource.username=root
spring.datasource.password=your_password
```

On first start, Hibernate (`ddl-auto=update`) creates all tables automatically. A default admin account is seeded by `DataInitializer` using credentials configured via `app.admin.*` properties (or env vars `EMAIL_ADMIN_USERNAME` / `EMAIL_ADMIN_PASSWORD`).

### 3. Start (both services)

```bash
chmod +x start.sh
./start.sh
```

Or start individually:

```bash
# Backend — http://localhost:8080/email-backend
cd backend && mvn spring-boot:run

# Frontend — http://localhost:5173/email/inbox
cd frontend && yarn dev
```

---

## Configuration

### Backend (`application.properties`)

| Property                          | Default          | Description              |
|-----------------------------------|------------------|--------------------------|
| `server.port`                     | `8080`           | Backend port             |
| `server.servlet.context-path`     | `/email-backend` | API context path         |
| `spring.jpa.hibernate.ddl-auto`   | `update`         | Schema auto-management   |
| `app.jwt.secret`                  | —                | JWT signing secret       |
| `app.jwt.expiration`              | —                | Token TTL (ms)           |

### Frontend (`.env.local`)

```env
VITE_API_BASE_URL=http://localhost:8080/email-backend
VITE_BASE_PATH=/email
```

---

## Mailbox Setup (Admin)

1. Log in as Admin → **Admin Panel → Mailboxes → + Add mailbox**

### Azure (Microsoft 365)

Register an app in Azure AD with `Mail.Read` and `Mail.ReadWrite` permissions (application, not delegated). Use **client credentials** flow.

| Field          | Value                           |
|----------------|---------------------------------|
| Mailbox Email  | The mailbox address to read     |
| Client ID      | Azure AD app client ID          |
| Client Secret  | Azure AD app client secret      |
| Tenant ID      | Azure AD tenant ID              |

### Gmail

Enable IMAP in Gmail settings and generate an **App Password** (Google Account → Security → 2-Step Verification → App Passwords).

| Field          | Value                      |
|----------------|----------------------------|
| Mailbox Email  | Gmail address              |
| App Password   | 16-character app password  |

---

## API Overview

Base URL: `http://localhost:8080/email-backend/api`

| Method   | Path                                        | Description                              |
|----------|---------------------------------------------|------------------------------------------|
| POST     | `/auth/login`                               | Login — returns JWT                      |
| GET      | `/mailbox/accessible`                       | List mailboxes for current user          |
| GET      | `/mailbox/{id}/emails`                      | List emails (paginated)                  |
| GET      | `/mailbox/{id}/emails/{msgId}`              | Get email + mark as read                 |
| PATCH    | `/mailbox/{id}/emails/{msgId}/mark-unread`  | Mark email as unread                     |
| GET      | `/admin/mailboxes`                          | List all mailbox configs (Admin)         |
| POST     | `/admin/mailboxes`                          | Create mailbox config (Admin)            |
| PUT      | `/admin/mailboxes/{id}`                     | Update mailbox config (Admin)            |
| DELETE   | `/admin/mailboxes/{id}`                     | Delete mailbox config (Admin)            |
| GET      | `/admin/users`                              | List users (Admin)                       |
| POST     | `/admin/users`                              | Create user (Admin)                      |
| PUT      | `/admin/users/{id}`                         | Update user (Admin)                      |
| POST     | `/admin/access/grant`                       | Grant mailbox access (Admin)             |
| POST     | `/admin/access/revoke`                      | Revoke mailbox access (Admin)            |
| GET      | `/admin/errors`                             | Error logs (Admin)                       |

---

## Roles & Access

| Role      | Capabilities                                                                                              |
|-----------|-----------------------------------------------------------------------------------------------------------|
| **Admin** | Full access — manage mailboxes, users, and access grants; read all mailboxes                              |
| **User**  | Read emails from mailboxes explicitly granted by Admin; can mark as unread and delete mailsif permitted   |
