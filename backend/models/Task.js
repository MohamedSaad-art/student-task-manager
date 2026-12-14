const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: [200, "Task title cannot exceed 200 characters"],
  },
  completed: {
    type: Boolean,
    default: false,
  },
  priority: {
    type: String,
    enum: ["High", "Medium", "Low"],
    default: "Medium",
  },
  completedAt: {
    type: Date,
  },
  dueDate: {
    type: String,
    validate: {
      validator: (value) => {
        if (!value) return true;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const parsed = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
      },
      message: "Deadline date must be a valid YYYY-MM-DD date",
    },
  },
  dueTime: {
    type: String,
    validate: {
      validator: (value) => !value || /^([01]\d|2[0-3]):[0-5]\d$/.test(value),
      message: "Deadline time must use HH:mm format",
    },
  },
});

const Task = mongoose.model("Task", taskSchema);

module.exports = Task;