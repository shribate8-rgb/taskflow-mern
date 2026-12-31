import TaskCard from "./TaskCard";

export default function TaskList({
  tasks,
  loading,
  hasAnyTasks,
  onAddTask,
  onView,
  onEdit,
  onDelete,
}) {
  if (loading) {
    return <div className="empty-state">Loading tasks...</div>;
  }

  if (tasks.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-icon">✓</div>
        {hasAnyTasks ? (
          <>
            <h3>No tasks match these filters</h3>
            <p>Try changing your search or filters.</p>
          </>
        ) : (
          <>
            <h3>No tasks yet</h3>
            <p>Add your first task to get started.</p>
            <button
              type="button"
              className="button button-primary"
              onClick={onAddTask}
            >
              ＋ Add Task
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="task-grid">
      {tasks.map((task) => (
        <TaskCard
          key={task._id || task.id}
          task={task}
          onView={onView}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}