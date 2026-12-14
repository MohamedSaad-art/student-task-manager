# Student Task Manager

A responsive dashboard for organizing student assignments and deadlines. Tasks
are stored in MongoDB through the Express API.

## Features

- Create, edit, complete, and delete tasks
- Optional due dates and exact deadline times
- Upcoming, due soon, overdue, and completed task statuses
- Task statistics, title search, and a navigable calendar with month, week, and day views
- Calendar task status indicators and direct access to task editing
- Live title search combined with all, pending, completed, overdue, and upcoming filters
- High, medium, and low task priorities with priority filtering and MongoDB persistence
- In-app deadline reminders for due-soon and overdue tasks (no browser notifications)
- Edit existing tasks in a responsive modal with save and cancel controls
- Weekly productivity chart based on recorded task completion dates
- Editable personal, education, and professional workspace profile
- Indian state and district suggestions, with available city and institution suggestions filtered by location
- Degree and department suggestions, while allowing custom entries for every education field
- Numeric current year and semester fields with ordinal display
- Optional profile photo upload (JPG, PNG, or WebP; up to 2 MB)
- Existing tasks without deadlines remain supported

The profile is one shared workspace profile because the application does not
currently include authentication or individual user accounts. Profile details
and the optional photo are stored in the shared MongoDB profile document. The
photo is included in the profile API response, so it is visible to clients that
can access this workspace API; this is not private per-user storage.

Location suggestion data is bundled under `frontend/public/data/`. The
state/district snapshot is based on the Government of India's IGOD district
directory (snapshot dated 2026-12-14); administrative boundaries can change.
City suggestions are GeoNames populated places mapped to those districts and
are not exhaustive (GeoNames data is licensed CC BY 4.0). The college list is
an AICTE-derived snapshot from `anburocky3/indian-colleges-data` (dated
2025-10-30), not a complete or authoritative college register. District and
city mappings may not cover every institution. Custom entries remain
supported. Degree and department suggestions are maintained in
`frontend/src/data/indianEducationSuggestions.js`. Current year accepts values
from 1 to 10 and current semester from 1 to 12.

## Run locally

1. Add your MongoDB connection string to `backend/.env` as `MONGO_URI=...`.
2. Start the API:

   ```sh
   cd backend
   npm install
   npm start
   ```

3. In a second terminal, start the frontend:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

The API listens on port `5000`; the Vite development server prints the local
frontend URL when it starts. Keep database credentials in the ignored `.env`
file and do not commit them.

## Stack

- React and Vite
- Node.js and Express
- MongoDB and Mongoose

- <img width="1917" height="896" alt="Screenshot 2026-12-14 161058" src="https://github.com/user-attachments/assets/16ee2fe4-bca6-4d34-9f1c-815723549dd9" />

<img width="1917" height="892" alt="Screenshot 2026-12-14 161028" src="https://github.com/user-attachments/assets/1d334b5a-9750-456f-a785-77bd248e6b97" />

<img width="1917" height="902" alt="Screenshot 2026-12-14 160949" src="https://github.com/user-attachments/assets/863989e4-8f0f-4881-93ce-e63e34cea9d9" />
