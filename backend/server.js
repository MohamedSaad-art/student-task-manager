
require("dotenv").config();

const mongoose = require("mongoose");
const express = require("express");
const cors = require("cors");
const Task = require("./models/Task");
const Profile = require("./models/Profile");

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const MAX_TITLE_LENGTH = 200;
const VALID_PRIORITIES = ["High", "Medium", "Low"];
const PROFILE_ID = "workspace-profile";
const MAX_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024;
const EMPTY_PROFILE = {
  _id: PROFILE_ID,
  fullName: "",
  email: "",
  photoUrl: "",
  photoData: "",
  college: "",
  state: "",
  district: "",
  city: "",
  degree: "",
  department: "",
  currentYear: "",
  currentYearNumber: null,
  currentSemesterNumber: null,
  graduationYear: null,
  summary: "",
};
const PROFILE_TEXT_LIMITS = {
  fullName: 100,
  email: 254,
  photoUrl: 2048,
  college: 150,
  state: 100,
  district: 100,
  city: 100,
  degree: 100,
  department: 120,
  currentYear: 80,
  summary: 1000,
};

const allowedOrigins = (process.env.FRONTEND_ORIGIN || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({
  origin: allowedOrigins.length
    ? (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin))
    : true,
  methods: ["GET", "POST", "PUT", "DELETE"],
}));
app.use(express.json({ limit: "4mb" }));

function isValidObjectId(id) {
  return typeof id === "string" && mongoose.isValidObjectId(id);
}

function getValidTitle(value) {
  if (typeof value !== "string") return null;
  const title = value.trim();
  return title && title.length <= MAX_TITLE_LENGTH ? title : null;
}

function validDueDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function validDueTime(value) {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function getDeadlineFields(body) {
  const updates = {};
  for (const [field, validator, label] of [
    ["dueDate", validDueDate, "deadline date"],
    ["dueTime", validDueTime, "deadline time"],
  ]) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
    const value = body[field];
    if (value === null || value === "") {
      updates[field] = null;
    } else if (!validator(value)) {
      return { valid: false, message: `Provide a valid ${label}.` };
    } else {
      updates[field] = value;
    }
  }
  return { valid: true, updates };
}

function getPriorityFields(body) {
  if (!Object.prototype.hasOwnProperty.call(body, "priority")) {
    return { valid: true, updates: {} };
  }
  if (typeof body.priority !== "string" || !VALID_PRIORITIES.includes(body.priority)) {
    return { valid: false, message: "Priority must be High, Medium, or Low." };
  }
  return { valid: true, updates: { priority: body.priority } };
}

function getProfileFields(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { valid: false, message: "Profile details must be sent as an object." };
  }

  const updates = {};
  for (const [field, limit] of Object.entries(PROFILE_TEXT_LIMITS)) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
    if (typeof body[field] !== "string") {
      return { valid: false, message: `${field} must be text.` };
    }
    const value = body[field].trim();
    if (value.length > limit) {
      return { valid: false, message: `${field} cannot exceed ${limit} characters.` };
    }
    updates[field] = value;
  }

  if (!updates.fullName) {
    return { valid: false, message: "Full name is required." };
  }
  if (updates.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(updates.email)) {
    return { valid: false, message: "Provide a valid email address." };
  }
  if (updates.photoUrl) {
    try {
      const photoUrl = new URL(updates.photoUrl);
      if (!["http:", "https:"].includes(photoUrl.protocol)) {
        return { valid: false, message: "Profile photo URL must use HTTP or HTTPS." };
      }
    } catch {
      return { valid: false, message: "Provide a valid profile photo URL." };
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "photoData")) {
    if (typeof body.photoData !== "string") {
      return { valid: false, message: "Profile photo data must be text." };
    }
    if (!body.photoData) {
      updates.photoData = "";
    } else {
      const photoMatch = body.photoData.match(
        /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/,
      );
      if (!photoMatch) {
        return { valid: false, message: "Upload a valid JPG, PNG, or WebP image." };
      }

      const image = Buffer.from(photoMatch[2], "base64");
      if (
        image.length === 0 ||
        image.length > MAX_PROFILE_PHOTO_BYTES ||
        image.toString("base64") !== photoMatch[2]
      ) {
        return { valid: false, message: "Profile photo must be 2 MB or smaller." };
      }

      const mimeType = photoMatch[1];
      const isJpeg = mimeType === "image/jpeg" &&
        image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff;
      const isPng = mimeType === "image/png" &&
        image.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const isWebp = mimeType === "image/webp" &&
        image.toString("ascii", 0, 4) === "RIFF" &&
        image.toString("ascii", 8, 12) === "WEBP";
      if (!isJpeg && !isPng && !isWebp) {
        return { valid: false, message: "The selected file does not match its image type." };
      }
      updates.photoData = body.photoData;
    }
  }

  for (const [field, minimum, maximum, label] of [
    ["currentYearNumber", 1, 10, "Current year"],
    ["currentSemesterNumber", 1, 12, "Current semester"],
  ]) {
    if (!Object.prototype.hasOwnProperty.call(body, field)) continue;
    const value = body[field];
    if (value === null || value === "") {
      updates[field] = null;
    } else if (
      (typeof value !== "number" && (typeof value !== "string" || !/^\d+$/.test(value))) ||
      !Number.isInteger(Number(value)) ||
      Number(value) < minimum ||
      Number(value) > maximum
    ) {
      return { valid: false, message: `${label} must be between ${minimum} and ${maximum}.` };
    } else {
      updates[field] = Number(value);
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "graduationYear")) {
    const year = body.graduationYear;
    if (year === null || year === "") {
      updates.graduationYear = null;
    } else if (
      (typeof year !== "number" && (typeof year !== "string" || !/^\d{4}$/.test(year))) ||
      !Number.isInteger(Number(year)) ||
      Number(year) < 1900 ||
      Number(year) > 2200
    ) {
      return { valid: false, message: "Graduation year must be a year between 1900 and 2200." };
    } else {
      updates.graduationYear = Number(year);
    }
  }

  if (Object.keys(updates).length === 0) {
    return { valid: false, message: "Provide at least one profile detail to update." };
  }
  return { valid: true, updates };
}

// Home route
app.get("/", (req, res) => {
  res.send("Student Task Manager Backend is Running!");
});

// Get all tasks
app.get("/api/tasks", async (req, res) => {
  try {
    const hasPagination = Object.prototype.hasOwnProperty.call(req.query, "page") ||
      Object.prototype.hasOwnProperty.call(req.query, "limit");
    let taskQuery = Task.find();
    if (hasPagination) {
      const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
      const requestedLimit = Number.parseInt(req.query.limit, 10) || 50;
      const limit = Math.min(Math.max(requestedLimit, 1), 100);
      taskQuery = taskQuery
        .sort({ _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
    }
    const tasks = await taskQuery;
    res.json(tasks);
  } catch (error) {
    console.error("Fetch Tasks Error:", error);
    res.status(500).json({ message: "Error fetching tasks" });
  }
});

// This app has no authentication; the profile is shared by this workspace.
app.get("/api/profile", async (req, res) => {
  try {
    const profile = await Profile.findById(PROFILE_ID).lean();
    res.json(profile || EMPTY_PROFILE);
  } catch (error) {
    console.error("Fetch Profile Error:", error);
    res.status(500).json({ message: "Error fetching profile" });
  }
});

app.put("/api/profile", async (req, res) => {
  try {
    const profileFields = getProfileFields(req.body);
    if (!profileFields.valid) {
      return res.status(400).json({ message: profileFields.message });
    }

    const profile = await Profile.findByIdAndUpdate(
      PROFILE_ID,
      { $set: profileFields.updates },
      { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
    );
    res.json(profile);
  } catch (error) {
    console.error("Update Profile Error:", error);
    const isClientError = error.name === "ValidationError" || error.name === "CastError";
    res.status(isClientError ? 400 : 500).json({
      message: isClientError ? error.message : "Error saving profile",
    });
  }
});

// Add a task
app.post("/api/tasks", async (req, res) => {
  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const title = getValidTitle(body.title);
    if (!title) {
      return res.status(400).json({
        message: "Task title must be text, non-empty, and no longer than 200 characters.",
      });
    }

    const deadline = getDeadlineFields(body);
    if (!deadline.valid) {
      return res.status(400).json({ message: deadline.message });
    }

    const priority = getPriorityFields(body);
    if (!priority.valid) {
      return res.status(400).json({ message: priority.message });
    }

    const newTask = new Task({ title, ...deadline.updates, ...priority.updates });
    const savedTask = await newTask.save();

    res.status(201).json(savedTask);
  } catch (error) {
    console.error(error);
    res.status(error.name === "ValidationError" ? 400 : 500).json({
      message: error.name === "ValidationError" ? error.message : "Error adding task",
    });
  }
});

// Update a task
app.put("/api/tasks/:id", async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid task id" });
    }

    const updates = {};
    const body = req.body && typeof req.body === "object" ? req.body : {};

    if (Object.prototype.hasOwnProperty.call(body, "title")) {
      const title = getValidTitle(body.title);
      if (!title) {
        return res.status(400).json({
          message: "Task title must be text, non-empty, and no longer than 200 characters.",
        });
      }

      updates.title = title;
    }

    if (Object.prototype.hasOwnProperty.call(body, "completed")) {
      if (typeof body.completed !== "boolean") {
        return res.status(400).json({ message: "Completed must be true or false." });
      }
      updates.completed = body.completed;
      updates.completedAt = body.completed ? new Date() : null;
    }

    const priority = getPriorityFields(body);
    if (!priority.valid) {
      return res.status(400).json({ message: priority.message });
    }
    Object.assign(updates, priority.updates);

    const deadline = getDeadlineFields(body);
    if (!deadline.valid) {
      return res.status(400).json({ message: deadline.message });
    }
    Object.assign(updates, deadline.updates);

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
    const isClientError = error.name === "ValidationError" || error.name === "CastError";
    res.status(isClientError ? 400 : 500).json({
      message: isClientError ? error.message : "Error updating task",
    });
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
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 5000,
      bufferTimeoutMS: 8000,
    });
    console.log(`MongoDB Connected Successfully (${mongoose.connection.name})`);
    server = app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("MongoDB Connection Error:", error.name, error.code || "");
    process.exit(1);
  }
}

async function shutdown() {
  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await mongoose.disconnect();
  } catch (error) {
    console.error("Error during server shutdown:", error.name, error.code || "");
    process.exitCode = 1;
  }
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

startServer();
