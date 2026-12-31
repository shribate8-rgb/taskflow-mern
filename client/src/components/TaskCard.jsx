
import { Eye, Pencil, Trash2 } from "lucide-react";

function formatDate(date) {
  if (!date) return "No due date";

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) {
    return "No due date";
  }

  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function TaskCard({
  task,
  onView,
  onEdit,
  onDelete,
}) {
  const id = task._id || task.id;

  return (
    <article className="task-card">
      <div className="task-card-top">
        <span
          className={`priority priority-${String(
            task.priority || "Medium"
          ).toLowerCase()}`}
        >
          {task.priority || "Medium"} Priority
        </span>

        <div className="task-actions">
          <button
            type="button"
            className="icon-action view-action"
            title="View Task"
            aria-label="View Task"
            onClick={() => onView(task)}
          >
            <Eye size={17} />
          </button>

          <button
            type="button"
            className="icon-action edit-action"
            title="Edit Task"
            aria-label="Edit Task"
            onClick={() => onEdit(task)}
          >
            <Pencil size={17} />
          </button>

          <button
            type="button"
            className="icon-action delete-action"
            title="Delete Task"
            aria-label="Delete Task"
            onClick={() => onDelete(id, task.title)}
          >
            <Trash2 size={17} />
          </button>
        </div>
      </div>

      <h3>{task.title}</h3>

      <p className="task-description">
        {task.description || "No description provided."}
      </p>

      <div className="task-card-category">
        <span className="category-badge">{task.categoryName}</span>
        <span className="project-badge">{task.projectName}</span>
      </div>

      <div className="task-card-bottom">
        <span
          className={`status status-${String(
            task.status || "Pending"
          )
            .toLowerCase()
            .replace(/\s+/g, "-")}`}
        >
          {task.status || "Pending"}
        </span>

        <span className="due-date">
          <span aria-hidden="true">◷</span>{" "}
          {formatDate(task.dueDate)}
        </span>
      </div>
    </article>
  );
}
