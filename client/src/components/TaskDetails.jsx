
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";

function formatDate(date, includeTime = false) {
  if (!date) return "Not available";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "Not available";
  }

  const options = {
    day: "2-digit",
    month: "short",
    year: "numeric",
  };

  if (includeTime) {
    options.hour = "2-digit";
    options.minute = "2-digit";
  }

  return parsed.toLocaleString("en-IN", options);
}

export default function TaskDetails({
  task,
  onBack,
  onEdit,
  onDelete,
  error,
  categoryName,
  projectName,
}) {
  if (!task) return null;

  return (
    <section className="task-details-page">
      <header className="topbar">
        <div>
          <p className="eyebrow">WORKSPACE / TASKS / DETAILS</p>
          <h1>Task Details</h1>
          <p>View and manage this task.</p>
        </div>
      </header>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <article className="add-task-container">
        <p className="eyebrow">TASK INFORMATION</p>
        <div className="task-details">
          <div className="task-detail-row">
            <span>Title</span>
            <strong>{task.title || "Untitled Task"}</strong>
          </div>
          <div className="task-detail-row">
            <span>Description</span>
            <p>{task.description || "No description provided."}</p>
          </div>
          <div className="task-detail-row">
            <span>Priority</span>
            <strong>{task.priority || "Medium"}</strong>
          </div>
          <div className="task-detail-row">
            <span>Status</span>
            <strong>{task.status || "Pending"}</strong>
          </div>
          <div className="task-detail-row">
            <span>Category</span>
            <strong>{categoryName}</strong>
          </div>
          <div className="task-detail-row">
            <span>Project</span>
            <strong>{projectName}</strong>
          </div>
          <div className="task-detail-row">
            <span>Due date</span>
            <strong>
              {task.dueDate
                ? formatDate(task.dueDate)
                : "No due date"}
            </strong>
          </div>
          <div className="task-detail-row">
            <span>Reminder setting</span>
            <strong>{task.reminderEnabled ? "Enabled" : "Disabled"}</strong>
          </div>
          {task.reminderAt && (
            <div className="task-detail-row">
              <span>Reminder date and time</span>
              <strong>{formatDate(task.reminderAt, true)}</strong>
            </div>
          )}
          <p className="reminder-delivery-note">
            Reminder settings are saved with this task. Browser notifications
            are best-effort and require TaskFlow to remain open.
          </p>
          <div className="task-detail-row">
            <span>Created</span>
            <strong>{formatDate(task.createdAt, true)}</strong>
          </div>
          <div className="task-detail-row">
            <span>Updated</span>
            <strong>{formatDate(task.updatedAt, true)}</strong>
          </div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={onBack}
          >
            <ArrowLeft size={17} />
            Back to Dashboard
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => onEdit(task)}
          >
            <Pencil size={17} />
            Edit
          </button>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => onDelete(task._id || task.id, task.title)}
          >
            <Trash2 size={17} />
            Delete
          </button>
        </div>
      </article>
    </section>
  );
}
