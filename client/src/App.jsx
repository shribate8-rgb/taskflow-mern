
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createTask,
  deleteTask,
  getTasks,
  updateTask,
} from "./api/tasks";
import { getCategories } from "./api/categories";
import { getProjects } from "./api/projects";
import TaskForm from "./components/TaskForm";
import TaskList from "./components/TaskList";
import TaskDetails from "./components/TaskDetails";
import CategoryManagement from "./components/CategoryManagement";
import ProjectManagement from "./components/ProjectManagement";

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [allTasks, setAllTasks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsError, setProjectsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [notificationPermission, setNotificationPermission] = useState(() =>
    typeof window !== "undefined" && "Notification" in window
      ? window.Notification.permission
      : "unsupported"
  );
  const [reminderDeliveryMessage, setReminderDeliveryMessage] = useState("");
  const [reminderDeliveryError, setReminderDeliveryError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [category, setCategory] = useState("");
  const [project, setProject] = useState("");
  const latestTasksRequest = useRef(0);
  const latestAllTasksRequest = useRef(0);
  const notifiedReminders = useRef(new Set());

  const loadCategories = useCallback(async () => {
    setCategoriesLoading(true);
    setCategoriesError("");

    try {
      setCategories(await getCategories());
    } catch (err) {
      setCategoriesError(err.message || "Could not load categories.");
    } finally {
      setCategoriesLoading(false);
    }
  }, []);

  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    setProjectsError("");

    try {
      setProjects(await getProjects());
    } catch (err) {
      setProjectsError(err.message || "Could not load projects.");
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  // Controls which page is displayed.
  const [showAddTask, setShowAddTask] = useState(false);
  const [showMyTasks, setShowMyTasks] = useState(false);
  const [showCategoryManagement, setShowCategoryManagement] = useState(false);
  const [showProjectManagement, setShowProjectManagement] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [viewingTask, setViewingTask] = useState(null);

  const loadTasks = useCallback(async (filters = {}) => {
    const requestId = ++latestTasksRequest.current;
    setLoading(true);
    setError("");

    try {
      const data = await getTasks({
        search: filters.search ?? debouncedSearch,
        status: filters.status ?? status,
        priority: filters.priority ?? priority,
        category: filters.category ?? category,
        project: filters.project ?? project,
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
  }, [debouncedSearch, status, priority, category, project]);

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
    loadCategories();
  }, [loadCategories]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (notificationPermission !== "granted") return undefined;

    let checking = false;

    async function checkDueReminders() {
      if (checking || document.visibilityState !== "visible") return;
      checking = true;

      try {
        const currentTasks = await getTasks();
        const now = Date.now();
        const gracePeriod = 2 * 60 * 1000;
        let deliveryMessage = "";

        for (const task of currentTasks) {
          if (!task.reminderEnabled || !task.reminderAt) continue;

          const reminderTime = new Date(task.reminderAt).getTime();
          if (
            !Number.isFinite(reminderTime) ||
            reminderTime > now ||
            now - reminderTime > gracePeriod
          ) {
            continue;
          }

          const taskId = task._id || task.id;
          if (!taskId) continue;
          const deduplicationKey = `${taskId}:${task.reminderAt}`;
          const storageKey = `taskflow:notified-reminder:${taskId}`;

          let previouslyNotified = notifiedReminders.current.has(
            deduplicationKey
          );
          try {
            previouslyNotified =
              previouslyNotified ||
              window.localStorage.getItem(storageKey) === task.reminderAt;
          } catch {
            deliveryMessage =
              "This browser cannot persist duplicate-prevention records; reminders may repeat after reload.";
          }

          if (previouslyNotified) continue;

          try {
            new window.Notification(`Task reminder: ${task.title}`, {
              body: `Reminder set for ${new Date(reminderTime).toLocaleString()}`,
            });
          } catch (err) {
            deliveryMessage = `Could not show a browser notification: ${
              err.message || "notification failed"
            }`;
            continue;
          }

          notifiedReminders.current.add(deduplicationKey);
          try {
            window.localStorage.setItem(storageKey, task.reminderAt);
          } catch {
            deliveryMessage =
              "A reminder notification was shown, but this browser could not persist its duplicate-prevention record.";
          }
        }

        setReminderDeliveryError("");
        setReminderDeliveryMessage(deliveryMessage);
      } catch (err) {
        setReminderDeliveryError(
          `Could not check saved reminders: ${err.message || "request failed"}`
        );
      } finally {
        checking = false;
      }
    }

    checkDueReminders();
    const intervalId = window.setInterval(checkDueReminders, 30 * 1000);
    document.addEventListener("visibilitychange", checkDueReminders);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", checkDueReminders);
    };
  }, [notificationPermission]);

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

  const tasksWithCategoryNames = useMemo(
    () =>
      tasks.map((task) => ({
        ...task,
        categoryName: getCategoryName(task.category, categories),
        projectName: getProjectName(task.project, projects),
      })),
    [tasks, categories, projects]
  );

  // Open the Add Task page.
  function openCreateForm() {
    setViewingTask(null);
    setShowMyTasks(false);
    setShowCategoryManagement(false);
    setShowProjectManagement(false);
    setEditingTask(null);
    setError("");
    setNotice("");
    setShowAddTask(true);
  }

  // Open the Edit Task page.
  function openEditForm(task) {
    setViewingTask(null);
    setShowMyTasks(false);
    setShowCategoryManagement(false);
    setShowProjectManagement(false);
    setEditingTask(task);
    setError("");
    setNotice("");
    setShowAddTask(true);
  }

  // Open task details as a full-page view.
  function openTaskDetails(task) {
    setViewingTask(task);
    setShowMyTasks(false);
    setShowCategoryManagement(false);
    setShowProjectManagement(false);
    setEditingTask(null);
    setShowAddTask(false);
    setError("");
    setNotice("");
  }

  // Return to the dashboard from any page.
  function returnToDashboard() {
    setViewingTask(null);
    setShowMyTasks(false);
    setShowCategoryManagement(false);
    setShowProjectManagement(false);
    setShowAddTask(false);
    setEditingTask(null);
    setError("");
    loadCategories();
    loadProjects();
  }

  function openMyTasks() {
    invalidateTasksRequest();
    setSearch("");
    setDebouncedSearch("");
    setStatus("");
    setPriority("");
    setCategory("");
    setProject("");
    setViewingTask(null);
    setShowCategoryManagement(false);
    setShowProjectManagement(false);
    setShowAddTask(false);
    setEditingTask(null);
    setError("");
    setNotice("");
    setShowMyTasks(true);
    loadTasks({
      search: "",
      status: "",
      priority: "",
      category: "",
      project: "",
    });
  }

  function openCategoryManagement() {
    setViewingTask(null);
    setShowMyTasks(false);
    setShowProjectManagement(false);
    setShowCategoryManagement(true);
    setShowAddTask(false);
    setEditingTask(null);
    setError("");
    setNotice("");
  }

  function openProjectManagement() {
    setViewingTask(null);
    setShowMyTasks(false);
    setShowCategoryManagement(false);
    setShowProjectManagement(true);
    setShowAddTask(false);
    setEditingTask(null);
    setError("");
    setNotice("");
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

  function handleCategoryChange(event) {
    invalidateTasksRequest();
    setCategory(event.target.value);
  }

  function handleProjectChange(event) {
    invalidateTasksRequest();
    setProject(event.target.value);
  }

  async function enableBrowserNotifications() {
    if (notificationPermission === "unsupported") return;

    try {
      const permission = await window.Notification.requestPermission();
      setNotificationPermission(permission);
      setReminderDeliveryMessage(
        permission === "granted"
          ? "Browser notifications are enabled while TaskFlow is open. Delivery is best-effort."
          : "Browser notification permission was not granted. Reminder settings will still be saved."
      );
      setReminderDeliveryError("");
    } catch (err) {
      setReminderDeliveryMessage("");
      setReminderDeliveryError(
        `Could not request browser notification permission: ${
          err.message || "permission request failed"
        }`
      );
    }
  }

  function renderReminderNotificationControl() {
    const label =
      notificationPermission === "unsupported"
        ? "Notifications unavailable"
        : notificationPermission === "granted"
          ? "Notifications enabled"
          : notificationPermission === "denied"
            ? "Notifications blocked"
            : "Enable notifications";

    return (
      <button
        type="button"
        className="button button-secondary"
        onClick={enableBrowserNotifications}
        disabled={notificationPermission !== "default"}
      >
        {label}
      </button>
    );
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
    setCategory("");
    setProject("");
  }

  const taskSection = (
    <section className="tasks-section">
      {!showMyTasks && (
        <div className="section-heading">
          <div>
            <h2>Your Tasks</h2>
            <p>Manage and track all your activities.</p>
          </div>

          <span className="task-count">{tasks.length} tasks</span>
        </div>
      )}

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

        <select
          value={category}
          onChange={handleCategoryChange}
          aria-label="Filter by category"
          disabled={categoriesLoading}
        >
          <option value="">All Categories</option>
          {categories.map((item) => (
            <option key={item._id || item.id} value={item._id || item.id}>
              {item.name}
            </option>
          ))}
        </select>

        <select
          value={project}
          onChange={handleProjectChange}
          aria-label="Filter by project"
          disabled={projectsLoading}
        >
          <option value="">All Projects</option>
          {projects.map((item) => (
            <option key={item._id || item.id} value={item._id || item.id}>
              {item.name}
            </option>
          ))}
        </select>

        {(search || status || priority || category || project) && (
          <button
            type="button"
            className="button button-secondary clear-button"
            onClick={clearFilters}
          >
            Clear filters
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

          <button type="button" onClick={() => setNotice("")}>
            ×
          </button>
        </div>
      )}

      {reminderDeliveryMessage && (
        <div className="alert alert-reminder" role="status">
          {reminderDeliveryMessage}
        </div>
      )}
      {reminderDeliveryError && (
        <div className="alert alert-error" role="status">
          {reminderDeliveryError}
        </div>
      )}

      <TaskList
        tasks={tasksWithCategoryNames}
        loading={loading}
        hasAnyTasks={allTasks.length > 0}
        onAddTask={openCreateForm}
        onView={openTaskDetails}
        onEdit={openEditForm}
        onDelete={handleDelete}
      />
    </section>
  );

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
            !showAddTask &&
            !showMyTasks &&
            !showCategoryManagement &&
            !showProjectManagement &&
            !viewingTask
              ? "active"
              : ""
          }`}
          onClick={returnToDashboard}
        >
          <span>▦</span> Dashboard
        </button>

        <button
          type="button"
          className={`nav-item ${showMyTasks ? "active" : ""}`}
          onClick={openMyTasks}
        >
          <span>☑</span> My Tasks
        </button>

        <button
          type="button"
          className={`nav-item ${showAddTask ? "active" : ""}`}
          onClick={openCreateForm}
          aria-label="Add Task"
        >
          <span>＋</span> Add Task
        </button>

        <button
          type="button"
          className={`nav-item ${showCategoryManagement ? "active" : ""}`}
          onClick={openCategoryManagement}
        >
          <span>▤</span> Categories
        </button>

        <button
          type="button"
          className={`nav-item ${showProjectManagement ? "active" : ""}`}
          onClick={openProjectManagement}
        >
          <span>▣</span> Projects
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
            categoryName={getCategoryName(viewingTask.category, categories)}
            projectName={getProjectName(viewingTask.project, projects)}
          />
        ) : showCategoryManagement ? (
          <CategoryManagement onBack={returnToDashboard} />
        ) : showProjectManagement ? (
          <ProjectManagement onBack={returnToDashboard} />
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
                categories={categories}
                categoriesLoading={categoriesLoading}
                categoriesError={categoriesError}
                projects={projects}
                projectsLoading={projectsLoading}
                projectsError={projectsError}
                onSave={handleSave}
                onCancel={returnToDashboard}
                saving={saving}
              />
            </section>
          </>
        ) : showMyTasks ? (
          <>
            <header className="topbar my-tasks-header">
              <div>
                <p className="eyebrow">WORKSPACE / TASKS</p>
                <h1>My Tasks</h1>
                <p>Manage all your tasks in one place.</p>
              </div>

              <div className="my-tasks-actions">
                {renderReminderNotificationControl()}
                <button
                  type="button"
                  className="button button-primary"
                  onClick={openCreateForm}
                >
                  <span>＋</span> Add Task
                </button>
              </div>
            </header>

            {taskSection}
          </>
        ) : (
          /* 3. Dashboard */
          <>
            <header className="topbar">
              <div>
                <p className="eyebrow">WORKSPACE / OVERVIEW</p>
                <h1>Task Dashboard</h1>
              </div>

              <div className="my-tasks-actions">
                {renderReminderNotificationControl()}
                <button
                  type="button"
                  className="button button-primary"
                  onClick={openCreateForm}
                >
                  <span>＋</span> New Task
                </button>
              </div>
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

            {taskSection}

            <footer className="page-footer">
              TaskFlow · Stay organized, stay productive.
            </footer>
          </>
        )}
      </main>
    </div>
  );
}

function getCategoryName(category, categories) {
  const categoryId =
    category && typeof category === "object"
      ? category._id || category.id
      : category;

  if (!categoryId) return "Uncategorized";

  return (
    categories.find((item) => (item._id || item.id) === categoryId)?.name ||
    "Category unavailable"
  );
}

function getProjectName(project, projects) {
  const projectId =
    project && typeof project === "object"
      ? project._id || project.id
      : project;

  if (!projectId) return "No Project";

  return (
    projects.find((item) => (item._id || item.id) === projectId)?.name ||
    "Project unavailable"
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
