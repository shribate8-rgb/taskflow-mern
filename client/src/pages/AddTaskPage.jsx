import { useState } from "react";
import { createTask } from "../api/tasks";

const initialForm = {
  title: "",
  description: "",
  priority: "Medium",
  dueDate: "",
  status: "Pending",
};

export default function AddTaskPage({ onCancel, onSuccess }) {
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function handleChange(e) {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (!form.title.trim()) {
      setError("Task title is required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      await createTask({
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        dueDate: form.dueDate || null,
      });

      onSuccess();
    } catch (err) {
      setError(err.message || "Unable to create task.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="add-task-page">
      <header className="topbar">
        <div>
          <p className="eyebrow">WORKSPACE / TASKS / NEW</p>
          <h1>Add New Task</h1>
        </div>

        <button
          type="button"
          className="button button-secondary"
          onClick={onCancel}
        >
          ← Back to Dashboard
        </button>
      </header>

      <section className="add-task-container">
        <div className="add-task-intro">
          <h2>Create a new task</h2>
          <p>Enter your task details below.</p>
        </div>

        <form className="task-form" onSubmit={handleSubmit}>
          <label htmlFor="title">Task title *</label>
          <input
            id="title"
            name="title"
            value={form.title}
            onChange={handleChange}
            placeholder="Enter task title"
            maxLength={100}
            required
          />

          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Describe your task"
            rows={5}
            maxLength={1000}
          />

          <div className="form-grid">
            <div>
              <label htmlFor="priority">Priority</label>
              <select
                id="priority"
                name="priority"
                value={form.priority}
                onChange={handleChange}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>

            <div>
              <label htmlFor="status">Status</label>
              <select
                id="status"
                name="status"
                value={form.status}
                onChange={handleChange}
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <label htmlFor="dueDate">Due date</label>
          <input
            id="dueDate"
            name="dueDate"
            type="date"
            value={form.dueDate}
            onChange={handleChange}
          />

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}

          <div className="form-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={onCancel}
              disabled={saving}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="button button-primary"
              disabled={saving}
            >
              {saving ? "Saving..." : "Create Task"}
            </button>
          </div>
        </form>
      </section>
    </main>
  );
}