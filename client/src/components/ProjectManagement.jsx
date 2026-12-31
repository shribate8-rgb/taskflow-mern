import { useCallback, useEffect, useState } from "react";
import {
  createProject,
  deleteProject,
  getProject,
  getProjects,
  updateProject,
} from "../api/projects";

const MAX_PROJECT_NAME_LENGTH = 100;

export default function ProjectManagement({ onBack }) {
  const [projects, setProjects] = useState([]);
  const [page, setPage] = useState("list");
  const [project, setProject] = useState(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      setProjects(await getProjects());
    } catch (err) {
      setError(err.message || "Could not load projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  function openCreate() {
    setProject(null);
    setName("");
    setPage("create");
    setError("");
    setNotice("");
  }

  async function openDetails(item) {
    setPage("details");
    setProject(null);
    setError("");
    setNotice("");
    setLoading(true);

    try {
      setProject(await getProject(item._id || item.id));
    } catch (err) {
      setError(err.message || "Could not load project details.");
    } finally {
      setLoading(false);
    }
  }

  function openEdit() {
    setName(project.name || "");
    setPage("edit");
    setError("");
    setNotice("");
  }

  function cancelForm() {
    setPage(page === "edit" ? "details" : "list");
    setName("");
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedName = name.trim();

    if (!trimmedName) {
      setError("Project name is required.");
      return;
    }

    if (trimmedName.length > MAX_PROJECT_NAME_LENGTH) {
      setError(
        `Project name cannot exceed ${MAX_PROJECT_NAME_LENGTH} characters.`
      );
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (page === "edit") {
        const result = await updateProject(
          project._id || project.id,
          trimmedName
        );
        setProject(result.data || { ...project, name: trimmedName });
        setPage("details");
        setNotice("Project updated successfully.");
      } else {
        await createProject(trimmedName);
        setPage("list");
        setNotice("Project created successfully.");
      }

      setName("");
      await loadProjects();
    } catch (err) {
      setError(err.message || "Unable to save project.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${item.name}"?`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await deleteProject(item._id || item.id);
      setProject(null);
      setPage("list");
      setNotice("Project deleted successfully.");
      await loadProjects();
    } catch (err) {
      setError(err.message || "Unable to delete project.");
    } finally {
      setSaving(false);
    }
  }

  const isForm = page === "create" || page === "edit";
  const title =
    page === "create"
      ? "Create Project"
      : page === "edit"
        ? "Edit Project"
        : page === "details"
          ? "Project Details"
          : "Projects";

  return (
    <>
      <header className="topbar">
        <div>
          <p className="eyebrow">WORKSPACE / PROJECTS</p>
          <h1>{title}</h1>
        </div>
        {page === "list" ? (
          <div className="project-header-actions">
            <button
              type="button"
              className="button button-secondary"
              onClick={onBack}
            >
              ← Dashboard
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={openCreate}
            >
              ＋ New Project
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="button button-secondary"
            onClick={isForm ? cancelForm : () => setPage("list")}
            disabled={saving}
          >
            {isForm ? "Cancel" : "← Back to Projects"}
          </button>
        )}
      </header>

      <section className="project-management">
        {page === "list" && (
          <div className="section-heading">
            <div>
              <h2>Your Projects</h2>
              <p>View and manage your projects.</p>
            </div>
            <span className="task-count">{projects.length} projects</span>
          </div>
        )}

        {error && (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
            {page === "list" && (
              <button type="button" onClick={loadProjects}>
                Retry
              </button>
            )}
          </div>
        )}

        {notice && (
          <div className="alert alert-success" role="status">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")}>
              ×
            </button>
          </div>
        )}

        {isForm ? (
          <form className="project-form" onSubmit={handleSubmit}>
            <div className="project-form-intro">
              <h2>{page === "edit" ? "Update project" : "Create a project"}</h2>
              <p>Give your project a clear, recognizable name.</p>
            </div>

            <label htmlFor="project-name">Project name *</label>
            <input
              id="project-name"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Website redesign"
              maxLength={MAX_PROJECT_NAME_LENGTH}
              required
              disabled={saving}
            />

            <div className="form-actions">
              <button
                type="button"
                className="button button-secondary"
                onClick={cancelForm}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="button button-primary"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : page === "edit"
                    ? "Update Project"
                    : "Create Project"}
              </button>
            </div>
          </form>
        ) : page === "details" ? (
          loading ? (
            <div className="empty-state">Loading project...</div>
          ) : project ? (
            <article className="project-details">
              <p className="eyebrow">PROJECT INFORMATION</p>
              <div className="project-detail-row">
                <span>Name</span>
                <strong>{project.name}</strong>
              </div>
              {project.createdAt && (
                <div className="project-detail-row">
                  <span>Created</span>
                  <strong>
                    {new Date(project.createdAt).toLocaleDateString("en-IN")}
                  </strong>
                </div>
              )}
              <div className="form-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={openEdit}
                  disabled={saving}
                >
                  Edit Project
                </button>
                <button
                  type="button"
                  className="button button-secondary delete-project-button"
                  onClick={() => handleDelete(project)}
                  disabled={saving}
                >
                  Delete Project
                </button>
              </div>
            </article>
          ) : (
            <div className="empty-state">Project details are unavailable.</div>
          )
        ) : loading ? (
          <div className="empty-state">Loading projects...</div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">▤</div>
            <h3>No projects yet</h3>
            <p>Create a project to organize your work.</p>
          </div>
        ) : (
          <div className="project-list">
            {projects.map((item) => (
              <article className="project-row" key={item._id || item.id}>
                <button
                  type="button"
                  className="project-open-button"
                  onClick={() => openDetails(item)}
                >
                  <span className="project-symbol" aria-hidden="true">
                    ▤
                  </span>
                  <strong>{item.name}</strong>
                  <span className="project-view-label">View details →</span>
                </button>
                <div className="project-actions">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => {
                      setProject(item);
                      setName(item.name || "");
                      setPage("edit");
                      setError("");
                      setNotice("");
                    }}
                    disabled={saving}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="text-button delete-text"
                    onClick={() => handleDelete(item)}
                    disabled={saving}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
