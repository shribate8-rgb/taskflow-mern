import { useEffect, useState } from "react";

const initialForm = {
  title: "",
  description: "",
  priority: "Medium",
  dueDate: "",
  status: "Pending",
  category: "",
  project: "",
  reminderAt: "",
  reminderEnabled: false,
};

function toLocalDateTimeInput(value) {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

export default function TaskForm({
  task,
  categories,
  categoriesLoading,
  categoriesError,
  projects,
  projectsLoading,
  projectsError,
  onSave,
  onCancel,
  saving,
}) {
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");

  useEffect(() => {
    if (task) {
      setForm({
        title: task.title || "",
        description: task.description || "",
        priority: task.priority || "Medium",
        dueDate: task.dueDate
          ? String(task.dueDate).slice(0, 10)
          : "",
        status: task.status || "Pending",
        category:
          task.category && typeof task.category === "object"
            ? task.category._id || task.category.id || ""
            : task.category || "",
        project:
          task.project && typeof task.project === "object"
            ? task.project._id || task.project.id || ""
            : task.project || "",
        reminderAt: toLocalDateTimeInput(task.reminderAt),
        reminderEnabled: task.reminderEnabled === true,
      });
    } else {
      setForm(initialForm);
    }

    setError("");
  }, [task]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((previous) => ({ ...previous, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!form.title.trim()) {
      setError("Task title is required.");
      return;
    }

    const reminderDate = form.reminderAt ? new Date(form.reminderAt) : null;
    if (
      form.reminderEnabled &&
      (!reminderDate || reminderDate.getTime() <= Date.now())
    ) {
      setError(
        "Enabled reminders must be scheduled for a future date and time."
      );
      return;
    }

    setError("");

    try {
      await onSave({
        ...form,
        title: form.title.trim(),
        description: form.description.trim(),
        dueDate: form.dueDate || null,
        category: form.category || null,
        project: form.project || null,
        reminderAt: reminderDate ? reminderDate.toISOString() : null,
        reminderEnabled: form.reminderEnabled,
      });
    } catch (err) {
      setError(err.message || "Unable to save task.");
    }
  }

  return (
    <form className="task-form" onSubmit={handleSubmit}>
      <div className="form-heading">
        <div>
          <h2>{task ? "Edit Task" : "Create New Task"}</h2>
          <p>Add details to organize your work.</p>
        </div>

        <button
          type="button"
          className="icon-button"
          onClick={onCancel}
          aria-label="Close form"
        >
          ×
        </button>
      </div>

      <label htmlFor="title">Task title *</label>
      <input
        id="title"
        name="title"
        value={form.title}
        onChange={handleChange}
        placeholder="e.g. Complete project documentation"
        maxLength={100}
        required
      />

      <label htmlFor="description">Description</label>
      <textarea
        id="description"
        name="description"
        value={form.description}
        onChange={handleChange}
        placeholder="Describe your task..."
        rows={4}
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

        <div>
          <label htmlFor="category">Category</label>
          <select
            id="category"
            name="category"
            value={form.category}
            onChange={handleChange}
            disabled={categoriesLoading}
          >
            <option value="">Uncategorized</option>
            {categories.map((category) => (
              <option
                key={category._id || category.id}
                value={category._id || category.id}
              >
                {category.name}
              </option>
            ))}
          </select>
          {categoriesError && (
            <p className="error-message" role="alert">
              {categoriesError}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="project">Project</label>
          <select
            id="project"
            name="project"
            value={form.project}
            onChange={handleChange}
            disabled={projectsLoading}
          >
            <option value="">No Project</option>
            {form.project &&
              !projects.some(
                (project) => (project._id || project.id) === form.project
              ) && (
                <option value={form.project}>
                  Currently assigned project unavailable
                </option>
              )}
            {projects.map((project) => (
              <option
                key={project._id || project.id}
                value={project._id || project.id}
              >
                {project.name}
              </option>
            ))}
          </select>
          {projectsLoading && <p className="form-hint">Loading projects...</p>}
          {projectsError && (
            <p className="error-message" role="alert">
              {projectsError}
            </p>
          )}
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

      <fieldset className="reminder-settings">
        <legend>Reminder</legend>
        <label className="reminder-toggle" htmlFor="reminderEnabled">
          <input
            id="reminderEnabled"
            name="reminderEnabled"
            type="checkbox"
            checked={form.reminderEnabled}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                reminderEnabled: event.target.checked,
              }))
            }
          />
          Enable reminder
        </label>
        <label htmlFor="reminderAt">Reminder date and time</label>
        <input
          id="reminderAt"
          name="reminderAt"
          type="datetime-local"
          value={form.reminderAt}
          onChange={handleChange}
          aria-describedby="reminder-delivery-note"
        />
        <p id="reminder-delivery-note" className="form-hint">
          This saves a reminder setting. Browser notifications are best-effort
          while TaskFlow is open; they are not delivered when it is closed.
        </p>
      </fieldset>

      {error && <p className="error-message">{error}</p>}

      <div className="form-actions">
        <button
          type="button"
          className="button button-secondary"
          onClick={onCancel}
        >
          Cancel
        </button>

        <button
          type="submit"
          className="button button-primary"
          disabled={saving}
        >
          {saving ? "Saving..." : task ? "Update Task" : "Create Task"}
        </button>
      </div>
    </form>
  );
}