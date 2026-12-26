# FundtTrack

**Institutional Fund Tracking and Transparency System.** A public website that shows how an institution's money is allocated and spent:

> Institution → Department → Project → Vendor → Transaction → Utilization

Built with HTML, CSS, vanilla JavaScript, Node.js, Express and MySQL.

![FundtTrack dashboard](docs/dashboard.png)

> All included data is fictional demonstration data. "Verified" means that a portal administrator checked a record. It is not an official audit.

## Features

| Everyone | Administrators |
|---|---|
| Dashboard with totals, pie, bar and line charts, and a Sankey diagram | Manage departments, projects, vendors and transactions |
| Browse and search departments, projects and vendors | Allocate funds to departments |
| Search and filter transactions | Verify or reject transactions, with a permanent history |
| Budget alerts at 80%, 100% and above 100% | Reply to feedback and update its status |
| Send feedback, report a transaction, check the status | |

## Set up on your computer

You need [Node.js](https://nodejs.org) 20 or newer and MySQL 8.0.16 or newer, with MySQL running.

1. **Install the packages** in the project folder:
   ```
   npm install
   ```
2. **Create your settings file.** Copy `.env.example` to `.env` (skip this if `.env` already exists) and fill in:
   - `DB_PASSWORD`: your MySQL password. Put it in quotes if it contains `#` or spaces.
   - `JWT_SECRET`: a long random text. The file shows a command that creates one.
   - `ADMIN_PASSWORD`: the password you want for the administrator, 10 to 72 characters.
3. **Create the database** with its tables and demo data:
   ```
   npm run db:setup
   ```
4. **Start the application:**
   ```
   npm start
   ```
5. Open <http://localhost:3000>. To log in as administrator, use `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`.

<details>
<summary>Create the database with MySQL Workbench instead</summary>

Run `database/database.sql`, then `database/seed.sql`. The administrator account stays locked until you run `npm run admin:password`.
</details>

### Commands

| Command | What it does |
|---|---|
| `npm start` | Starts the application |
| `npm run dev` | Starts it, and restarts after each backend change |
| `npm run db:setup` | Creates what is missing and keeps existing data. Also sets the administrator password from `.env` |
| `npm run db:reset` | **Deletes all data**, then creates the demo database again |
| `npm run admin:password` | Applies a new `ADMIN_PASSWORD` from `.env` |
| `npm test` | Runs the API tests in temporary databases, never in your own |

### If something goes wrong

| Message | Solution |
|---|---|
| `Access denied for user` | Check `DB_USER` and `DB_PASSWORD` in `.env` |
| `ECONNREFUSED` | Start MySQL (Windows: Services → MySQL80 → Start) |
| `Unknown database` | Run `npm run db:setup` |
| `Port 3000 is already in use` | Change `PORT` in `.env` |

## How it is organised

```
backend/
  config/        Settings from .env, and the MySQL connection pool
  routes/        Which address calls which function, and who may use it
  controllers/   The work for each request: check input, run SQL, reply
  middleware/    Checks shared by many routes: login, rate limits, errors
  utils/         Helpers: validation, SQL building, budget rules
  app.js         Puts the Express app together
  server.js      Checks the database, then starts listening
database/        database.sql (tables and views), seed.sql (demo data)
frontend/
  css/           base (colours), layout (page frame), components (cards, tables)
  js/            Shared code: api, layout, ui, format, charts, sankey
  js/pages/      One script for each HTML page
scripts/         Database setup and administrator password
tests/           API tests
```

**What happens when you open the Projects page:**

1. `projects.html` loads `js/pages/projects.js`, which calls `api.get('/projects')`.
2. Express receives `GET /api/projects`. The middleware checks who is logged in.
3. `routes/projectRoutes.js` passes the request to `controllers/projectController.js`.
4. The controller checks the filters, runs a parameterized SQL query and replies with JSON.
5. The page script turns the JSON into a table.

## Database

```mermaid
erDiagram
  departments ||--o{ fund_allocations : receives
  departments ||--o{ projects : runs
  projects ||--o{ transactions : "pays through"
  vendors ||--o{ transactions : receives
  transactions ||--o{ verification_records : "history of"
  transactions |o--o{ feedback : "reported in"
  users |o--o{ transactions : creates
  users |o--o{ verification_records : writes
  users |o--o{ feedback : sends
```

## Design decisions

- **Totals are calculated, not stored.** SQL views add up the transactions, so every page shows the same figures.
- **Utilized means paid.** Pending and failed payments do not count. A paid but rejected transaction does count, because the money has already left.
- **A transaction does not store its department.** It is known from the project, so the two can never disagree.
- **Project budgets cannot exceed the department's funds.** Row locks keep this true when two administrators save at the same moment.
- **Spending above a project's budget is recorded and raises an alert.** Refusing it would hide a real problem.
- **Transactions cannot be deleted**, and editing one sets its verification back to pending.

## Security

- Passwords are hashed with bcrypt. Login uses a signed token in an `HttpOnly`, `SameSite=Strict` cookie, which page scripts cannot read and other websites cannot use.
- The backend checks the role on every request. Hiding a button is never the only protection.
- All SQL values are sent as parameters, and all database text is escaped before it is shown.
- Repeated failed logins and mass feedback are limited.
- Vendor contact details and the names of feedback senders are visible to administrators only.
- A MySQL server on another computer is always contacted over TLS with a checked certificate.
- To host it publicly, set `NODE_ENV=production` (login then requires HTTPS) and use a MySQL user that only has access to this database.

## API

All addresses start with `/api`. "Admin" needs an administrator login.

| Address | Methods | Access |
|---|---|---|
| `/auth/register`, `/auth/login`, `/auth/logout` | POST | Everyone |
| `/auth/session` | GET | Everyone |
| `/dashboard/summary`, `/dashboard/charts`, `/dashboard/sankey`, `/dashboard/alerts` | GET | Everyone |
| `/departments`, `/projects`, `/vendors` | GET, POST | GET everyone, POST admin |
| `/departments/:id`, `/projects/:id`, `/vendors/:id` | GET, PUT, DELETE | GET everyone, others admin |
| `/allocations` | GET, POST | GET everyone, POST admin |
| `/allocations/:id` | PUT, DELETE | Admin |
| `/transactions` | GET, POST | GET everyone, POST admin |
| `/transactions/:id` | GET, PUT | GET everyone, PUT admin |
| `/verification` | GET | Admin |
| `/verification/:transactionId` | POST | Admin |
| `/feedback` | POST, GET | POST everyone, GET admin |
| `/feedback/status/:code` | GET | Everyone |
| `/feedback/mine` | GET | Logged-in users |
| `/feedback/:id` | PUT | Admin |

`GET /transactions` accepts `search`, `department`, `project`, `vendor`, `payment_status`, `verification_status`, `from`, `to`, `page` and `limit`.
