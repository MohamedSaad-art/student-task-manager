# Student Task Manager

A simple full-stack web application to manage student tasks and assignments.

## Features

- Add new tasks
- View all tasks
- Edit existing tasks
- Delete tasks
- Mark tasks as completed
- Validate empty task titles
- Store tasks in MongoDB
- Preserve tasks after refreshing the page
- Backend input validation and error handling

## Technologies Used

- **React.js** – Frontend
- **Node.js** – Backend runtime
- **Express.js** – Backend framework
- **MongoDB** – Database
- **Mongoose** – MongoDB object modelling

## Project Structure

- `frontend/` – React application
- `backend/` – Express server and API
- `backend/models/` – MongoDB task model

## Running the Project

### 1. Clone the repository

```bash
git clone https://github.com/MohamedSaad-art/student-task-manager.git
cd student-task-manager
```

### 2. Start the backend

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder and add your MongoDB connection string:

```env
MONGO_URI=your_mongodb_connection_string
```

Start the backend:

```bash
node server.js
```

### 3. Start the frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the local URL shown by Vite in your browser.

## Testing

The following features were manually tested:

- Adding tasks
- Viewing tasks
- Editing tasks
- Marking tasks as completed
- Deleting tasks
- Rejecting empty or spaces-only task titles
- Checking that tasks remain after refreshing the page

## CodeZero AI Development Experience

CodeZero was used as an AI development assistant during the project.

Three development activities completed:

1. **Code Explanation:** Used CodeZero to understand the existing backend code, including Express, MongoDB, and CRUD APIs. Reviewed the explanation against the actual code.

2. **Security and Code Quality Review:** Asked CodeZero to review the backend and identify input validation, CORS, database connection, and error-handling issues. Reviewed its findings.

3. **Backend Improvements:** Used CodeZero to update `server.js` and the Task model. Manually tested the main task operations and checked that the changes were committed and pushed to GitHub.

## Project Status

Core task management features implemented and manually tested. Further improvements and assessment documentation are in progress.

## Author

Mohamed Saad

GitHub: https://github.com/MohamedSaad-art
