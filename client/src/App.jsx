
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
} from "./api/tasks";
import TaskForm from "./components/TaskForm";
import TaskList from "./components/TaskList";
import TaskDetails from "./components/TaskDetails";

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [allTasks, setAllTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const latestTasksRequest = useRef(0);
  const latestAllTasksRequest = useRef(0);

  // Controls which page is displayed.
  const [showAddTask, setShowAddTask] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [viewingTask, setViewingTask] = useState(null);

  const loadTasks = useCallback(async () => {
    const requestId = ++latestTasksRequest.current;
    setLoading(true);
    setError("");

    try {
      const data = await getTasks({
        search: debouncedSearch,
        status,
        priority,
      });
      if (requestId === latestTasksRequest.current) {
        setTasks(data);
      }
    } catch (err) {
      if (requestId === latestTasksRequest.current) {
        setError(err.message || "Could not load tasks.");
      }
    } finally {
      if (requestId === latestTasksRequest.current) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, status, priority]);

  const loadAllTasks = useCallback(async () => {
    const requestId = ++latestAllTasksRequest.current;

    try {
      const data = await getTasks();
      if (requestId === latestAllTasksRequest.current) {
        setAllTasks(data);
      }
    } catch (err) {
      if (requestId === latestAllTasksRequest.current) {
        setError(err.message || "Could not load task statistics.");
      }
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    loadAllTasks();
  }, [loadAllTasks]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [search]);

  const stats = useMemo(
    () => ({
      total: allTasks.length,
      pending: allTasks.filter((t) => t.status === "Pending").length,
      progress: allTasks.filter((t) => t.status === "In Progress").length,
      completed: allTasks.filter((t) => t.status === "Completed").length,
    }),
    [allTasks]
  );

  // Open the Add Task page.
  function openCreateForm() {
    setViewingTask(null);
    setEditingTask(null);
    setError("");
    setNotice("");
    setShowAddTask(true);
  }

  // Open the Edit Task page.
  function openEditForm(task) {
    setViewingTask(null);
    setEditingTask(task);
    setError("");
    setNotice("");
    setShowAddTask(true);
  }

  // Open task details as a full-page view.
  function openTaskDetails(task) {
    setViewingTask(task);
    setEditingTask(null);
    setShowAddTask(false);
    setError("");
    setNotice("");
  }

  // Return to the dashboard from any page.
  function returnToDashboard() {
    setViewingTask(null);
    setShowAddTask(false);
    setEditingTask(null);
    setError("");
  }

  function handleSearchChange(event) {
    invalidateTasksRequest();
    setSearch(event.target.value);
  }

  function handleStatusChange(event) {
    invalidateTasksRequest();
    setStatus(event.target.value);
  }

  function handlePriorityChange(event) {
    invalidateTasksRequest();
    setPriority(event.target.value);
  }

  function invalidateTasksRequest() {
    latestTasksRequest.current += 1;
    setLoading(false);
  }

  // Create or update a task.
  async function handleSave(formData) {
    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (editingTask) {
        const id = editingTask._id || editingTask.id;
        await updateTask(id, formData);
        setNotice("Task updated successfully.");
      } else {
        await createTask(formData);
        setNotice("Task created successfully.");
      }

      setShowAddTask(false);
      setEditingTask(null);
      setViewingTask(null);

      // Refresh the dashboard after saving.
      await Promise.all([loadTasks(), loadAllTasks()]);
    } catch (err) {
      setError(err.message || "Unable to save task.");
      throw err;
    } finally {
      setSaving(false);
    }
  }

  // Delete a task.
  async function handleDelete(id, title, returnToDashboard = false) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${title}"?`
    );

    if (!confirmed) return;

    setError("");
    setNotice("");

    try {
      await deleteTask(id);
      if (returnToDashboard) {
        setViewingTask(null);
        setEditingTask(null);
        setShowAddTask(false);
      }
      setNotice("Task deleted successfully.");
      await Promise.all([loadTasks(), loadAllTasks()]);
    } catch (err) {
      setError(err.message || "Unable to delete task.");
    }
  }

  // Clear search and filters.
  function clearFilters() {
    invalidateTasksRequest();
    setSearch("");
    setDebouncedSearch("");
    setStatus("");
    setPriority("");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a
          className="brand"
          href="/"
          aria-label="TaskFlow home"
          onClick={(e) => {
            e.preventDefault();
            returnToDashboard();
          }}
        >
          <span className="brand-icon">✓</span>
          <span>TaskFlow</span>
        </a>

        <p className="sidebar-label">WORKSPACE</p>

        <button
          type="button"
          className={`nav-item ${
            !showAddTask && !viewingTask ? "active" : ""
          }`}
          onClick={returnToDashboard}
        >
          <span>▦</span> Dashboard
        </button>

        <button
          type="button"
          className={`nav-item ${showAddTask ? "active" : ""}`}
          onClick={openCreateForm}
        >
          <span>☑</span> My Tasks
        </button>

        <div className="sidebar-footer">
          <div className="avatar">TF</div>
          <div>
            <strong>My Workspace</strong>
            <p>Personal task manager</p>
          </div>
        </div>
      </aside>

      <main className="main-content">
        {/* 1. Task Details full-page view */}
        {viewingTask ? (
          <TaskDetails
            task={viewingTask}
            onBack={returnToDashboard}
            onEdit={openEditForm}
            onDelete={(id, title) => handleDelete(id, title, true)}
            error={error}
          />
        ) : showAddTask ? (
          /* 2. Add Task / Edit Task page */
          <>
            <header className="topbar">
              <div>
                <p className="eyebrow">WORKSPACE / TASKS / NEW</p>
                <h1>{editingTask ? "Edit Task" : "Add New Task"}</h1>
              </div>

              <button
                type="button"
                className="button button-secondary"
                onClick={returnToDashboard}
                disabled={saving}
              >
                ← Back to Dashboard
              </button>
            </header>

            <section className="add-task-container">
              <div className="add-task-intro">
                <h2>
                  {editingTask ? "Update your task" : "Create a new task"}
                </h2>

                <p>
                  {editingTask
                    ? "Modify the task details below."
                    : "Enter your task details, set a priority, and organize your work."}
                </p>
              </div>

              {error && (
                <div className="alert alert-error" role="alert">
                  {error}
                </div>
              )}

              <TaskForm
                task={editingTask}
                onSave={handleSave}
                onCancel={returnToDashboard}
                saving={saving}
              />
            </section>
          </>
        ) : (
          /* 3. Dashboard */
          <>
            <header className="topbar">
              <div>
                <p className="eyebrow">WORKSPACE / OVERVIEW</p>
                <h1>Task Dashboard</h1>
              </div>

              <button
                type="button"
                className="button button-primary"
                onClick={openCreateForm}
              >
                <span>＋</span> New Task
              </button>
            </header>

            <section className="welcome-panel">
              <div>
                <p className="eyebrow light-eyebrow">
                  YOUR PRODUCTIVITY SPACE
                </p>
                <h2>Plan your work. Achieve your goals.</h2>
                <p>Organize tasks, track progress, and stay focused.</p>
              </div>

              <div className="welcome-symbol" aria-hidden="true">
                ✓
              </div>
            </section>

            <section className="stats-grid" aria-label="Task statistics">
              <StatCard
                label="Total Tasks"
                value={stats.total}
                symbol="▤"
                tone="blue"
              />

              <StatCard
                label="Pending"
                value={stats.pending}
                symbol="◷"
                tone="orange"
              />

              <StatCard
                label="In Progress"
                value={stats.progress}
                symbol="↗"
                tone="purple"
              />

              <StatCard
                label="Completed"
                value={stats.completed}
                symbol="✓"
                tone="green"
              />
            </section>

            <section className="tasks-section">
              <div className="section-heading">
                <div>
                  <h2>Your Tasks</h2>
                  <p>Manage and track all your activities.</p>
                </div>

                <span className="task-count">
                  {tasks.length} tasks
                </span>
              </div>

              <div className="filters">
                <div className="search-box">
                  <span aria-hidden="true">⌕</span>

                  <input
                    type="search"
                    placeholder="Search by task title..."
                    value={search}
                    onChange={handleSearchChange}
                    aria-label="Search tasks by title"
                  />
                </div>

                <select
                  value={status}
                  onChange={handleStatusChange}
                  aria-label="Filter by status"
                >
                  <option value="">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>

                <select
                  value={priority}
                  onChange={handlePriorityChange}
                  aria-label="Filter by priority"
                >
                  <option value="">All Priorities</option>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>

                {(search || status || priority) && (
                  <button
                    type="button"
                    className="button button-secondary clear-button"
                    onClick={clearFilters}
                  >
                    Clear
                  </button>
                )}
              </div>

              {error && (
                <div className="alert alert-error" role="alert">
                  <span>{error}</span>

                  <button
                    type="button"
                    onClick={() => {
                      loadTasks();
                      loadAllTasks();
                    }}
                  >
                    Retry
                  </button>
                </div>
              )}

              {notice && (
                <div className="alert alert-success" role="status">
                  {notice}

                  <button
                    type="button"
                    onClick={() => setNotice("")}
                  >
                    ×
                  </button>
                </div>
              )}

              <TaskList
                tasks={tasks}
                loading={loading}
                onView={openTaskDetails}
                onEdit={openEditForm}
                onDelete={handleDelete}
              />
            </section>

            <footer className="page-footer">
              TaskFlow · Stay organized, stay productive.
            </footer>
          </>
        )}
      </main>
    </div>
  );
}

function StatCard({ label, value, symbol, tone }) {
  return (
    <article className="stat-card">
      <div>
        <p>{label}</p>
        <strong>{value}</strong>
      </div>

      <div className={`stat-symbol ${tone}`} aria-hidden="true">
        {symbol}
      </div>
    </article>
  );
}
