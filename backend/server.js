
require("dotenv").config();

const mongoose = require("mongoose");
const express = require("express");
const cors = require("cors");
const Task = require("./models/Task");

const app = express();
const PORT = process.env.PORT || 5000;
const MAX_TITLE_LENGTH = 200;

const allowedOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
app.use(cors({
  origin: allowedOrigin,
  methods: ["GET", "POST", "PUT", "DELETE"],
}));
app.use(express.json({ limit: "16kb" }));

function isValidObjectId(id) {
  return typeof id === "string" && mongoose.isValidObjectId(id);
}

function getValidTitle(value) {
  if (typeof value !== "string") {
    return null;
  }

  const title = value.trim();
  if (!title) {
    return null;
  }

  if (title.length > MAX_TITLE_LENGTH) {
    return null;
  }

  return title;
}

// Home route
app.get("/", (req, res) => {
  res.send("Student Task Manager Backend is Running!");
});

// Get all tasks
app.get("/api/tasks", async (req, res) => {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const requestedLimit = Number.parseInt(req.query.limit, 10) || 50;
    const limit = Math.min(Math.max(requestedLimit, 1), 100);
    const tasks = await Task.find()
      .sort({ _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit);

    res.json(tasks);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error fetching tasks" });
  }
});


// Add a task
app.post("/api/tasks", async (req, res) => {
  try {
    const title = getValidTitle(req.body && req.body.title);

    if (!title) {
      return res.status(400).json({
        message: "Task title must be text, cannot be empty, and cannot exceed 200 characters",
      });
    }

    const newTask = new Task({ title });
    const savedTask = await newTask.save();

    res.status(201).json(savedTask);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Error adding task" });
  }
});

// Update a task
app.put("/api/tasks/:id", async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid task id" });
    }

    const updates = {};
    const body = req.body || {};

    if (Object.prototype.hasOwnProperty.call(body, "title")) {
      if (typeof body.title !== "string") {
        return res.status(400).json({ message: "Task title must be text" });
      }

      const title = getValidTitle(body.title);

      if (!title) {
        return res.status(400).json({
          message: "Task title cannot be empty or exceed 200 characters",
        });
      }

      updates.title = title;
    }

    if (Object.prototype.hasOwnProperty.call(body, "completed")) {
      if (typeof body.completed !== "boolean") {
        return res.status(400).json({ message: "Completed must be true or false" });
      }

      updates.completed = body.completed;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: "No valid updates provided",
      });
    }

    const updatedTask = await Task.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!updatedTask) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    res.json(updatedTask);
  } catch (error) {
    console.error("Update Task Error:", error);
    res.status(500).json({ message: "Error updating task" });
  }
});

// Delete a task
app.delete("/api/tasks/:id", async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid task id" });
    }

    const deletedTask = await Task.findByIdAndDelete(req.params.id);

    if (!deletedTask) {
      return res.status(404).json({ message: "Task not found" });
    }

    res.json({ message: "Task deleted successfully" });
  } catch (error) {
    console.error("Delete Task Error:", error);
    res.status(500).json({ message: "Error deleting task" });
  }
});

app.use((req, res) => {
  res.status(404).json({ message: "API route not found" });
});

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ message: "Invalid JSON body" });
  }

  if (error && error.status === 413) {
    return res.status(413).json({ message: "Request body is too large" });
  }

  console.error(error);
  return res.status(500).json({ message: "Internal server error" });
});

let server;

async function startServer() {
  if (!process.env.MONGO_URI) {
    console.error("MongoDB Connection Error: MONGO_URI is not configured");
    process.exit(1);
  }

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB Connected Successfully");
    console.log("Connected Database:", mongoose.connection.name);

    server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("MongoDB Connection Error:", error);
    process.exit(1);
  }
}

async function shutdown() {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  await mongoose.disconnect();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

startServer();
