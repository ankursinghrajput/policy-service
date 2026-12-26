# Policy Service

A small Node.js project that covers two tasks:

1. **Policy data:** load insurance policies from an Excel/CSV file into MongoDB, search them by username, and get the policies grouped by user.
2. **Server tools:** restart the server when CPU usage reaches 70%, and save a message to the database at a set day and time.

Built with Express and Mongoose.

## Setup

You need Node 20.19+ and MongoDB running.

```bash
npm install
cp .env.example .env
npm start
```

On Windows use `copy` instead of `cp`. The server runs on http://localhost:3000, and the settings are in `.env`.

Run the tests with `npm test`.

## API

| Task | Method | URL | What it does |
|------|--------|-----|--------------|
| 1 | POST | `/api/upload` | Upload an `.xlsx` or `.csv` file (form field `file`) |
| 1 | GET | `/api/policies/search?username=Lura Lucca` | Policies for one user |
| 1 | GET | `/api/policies/aggregate?page=1&limit=50` | Policy count, total premium and policies for each user |
| 2 | POST | `/api/messages` | Schedule a message |
| 2 | GET | `/api/messages` | Messages saved so far |
| 2 | GET | `/api/messages/scheduled` | All scheduled messages and their status |
| 2 | GET | `/health` | Server, database and CPU status |

Upload a file (there is a small one in `sample/`):

```bash
curl -F "file=@sample/policies-sample.csv" http://localhost:3000/api/upload
```

Body for scheduling a message:

```json
{
  "message": "Renewal reminder",
  "day": "2026-12-31",
  "time": "18:30"
}
```

`day` can also be a weekday like `friday`, and `time` can be `6:30 PM`. Times use the `TIMEZONE` from `.env` unless you send a `timezone`.

## How it works

### Task 1

**Upload:** the file is read and saved in a worker thread, so the API stays responsive. Agents, users, accounts, LOBs, carriers and policies each go in their own collection. Uploading the same file again updates the records instead of duplicating them.

### Task 2

**CPU restart:** usage is checked every second. After three readings in a row at 70% or more, the server shuts down and a new one starts. To try it, set `ENABLE_DEBUG_ROUTES=true` and call `POST /debug/burn?ms=15000`.

**Messages:** they wait in MongoDB until their time comes, so a restart doesn't lose them.

## Notes

- Username means the `firstname` column. Search ignores case but needs the full name.
- Some people in the sheet share an email, so users are matched on name, email and date of birth together.
- Rows without a policy number or first name are skipped and listed in the upload response.
- The code was written with AI assistance, and `setup-git.sh` created the initial commits.