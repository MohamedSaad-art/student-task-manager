import { useState, useEffect } from "react";
import "./App.css";

function App() {
  const [task, setTask] = useState("");
  const [tasks, setTasks] = useState([]);
  useEffect(() => {
  fetch("http://localhost:5000/api/tasks")
    .then((response) => response.json())
    .then((data) => setTasks(data))
    .catch((error) => console.error("Error fetching tasks:", error));
}, []);

  async function addTask() {
  if (task.trim() === "") {
    alert("Please enter a task!");
    return;
  }

  try {
    const response = await fetch("http://localhost:5000/api/tasks", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ title: task }),
    });

    if (!response.ok) {
      throw new Error("Failed to add task");
    }

    const newTask = await response.json();
    setTasks([...tasks, newTask]);
    setTask("");
  } catch (error) {
    console.error("Error adding task:", error);
    alert("Could not add task. Please try again.");
  }
}

  async function deleteTask(id) {
  try {
    const response = await fetch(`http://localhost:5000/api/tasks/${id}`, {
      method: "DELETE",
    });

    if (!response.ok) {
      throw new Error("Failed to delete task");
    }

    setTasks(tasks.filter((item) => item._id !== id));
  } catch (error) {
    console.error("Error deleting task:", error);
    alert("Could not delete task. Please try again.");
  }
}
  async function editTask(id) {
  const newTitle = prompt("Enter the updated task:");

  if (!newTitle || newTitle.trim() === "") {
    return;
  }

  try {
    const response = await fetch(
      `http://localhost:5000/api/tasks/${id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ title: newTitle.trim() }),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to update task");
    }

    const updatedTask = await response.json();

    setTasks(
      tasks.map((item) =>
        item._id === id ? updatedTask : item
      )
    );
  } catch (error) {
    console.error("Error updating task:", error);
    alert("Could not update task. Please try again.");
  }
}

  async function toggleComplete(id) {
  const currentTask = tasks.find((item) => item._id === id);

  if (!currentTask) return;

  try {
    const response = await fetch(
      `http://localhost:5000/api/tasks/${id}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: currentTask.title,
          completed: !currentTask.completed,
        }),
      }
    );

    if (!response.ok) {
      throw new Error("Failed to update task");
    }

    const updatedTask = await response.json();

    setTasks(
      tasks.map((item) =>
        item._id === id ? updatedTask : item
      )
    );
  } catch (error) {
    console.error("Error updating task:", error);
    alert("Could not update task. Please try again.");
  }
}

  return (
    <div className="input section">
      <h1>Student Task Manager</h1>
      <p>Manage your assignments and daily tasks.</p>

      <input
        type="text"
        placeholder="Enter your task"
        value={task}
        onChange={(e) => setTask(e.target.value)}
      />

      <button onClick={addTask}>Add Task</button>

      <h2>My Tasks</h2>

      <ul>
        {tasks.map((item) => (
          <li key={item._id}>
            <span
              style={{
                textDecoration: item.completed ? "line-through" : "none",
              }}
            >
              {item.title}
            </span>

            <button onClick={() => toggleComplete(item._id)}>
              {item.completed ? "Undo" : "Complete"}
            </button>
            <button onClick={() => editTask(item._id)}>Edit</button>

            <button onClick={() => deleteTask(item._id)}>Delete</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default App;