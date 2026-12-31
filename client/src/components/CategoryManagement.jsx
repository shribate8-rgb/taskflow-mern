import { useCallback, useEffect, useState } from "react";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../api/categories";

export default function CategoryManagement({ onBack }) {
  const [categories, setCategories] = useState([]);
  const [name, setName] = useState("");
  const [editingCategory, setEditingCategory] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      setCategories(await getCategories());
    } catch (err) {
      setError(err.message || "Could not load categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  function resetForm() {
    setName("");
    setEditingCategory(null);
    setError("");
  }

  function startEditing(category) {
    setEditingCategory(category);
    setName(category.name || "");
    setError("");
    setNotice("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const trimmedName = name.trim();

    if (!trimmedName) {
      setError("Category name is required.");
      return;
    }

    if (trimmedName.length > 50) {
      setError("Category name cannot exceed 50 characters.");
      return;
    }

    setSaving(true);
    setError("");
    setNotice("");

    try {
      if (editingCategory) {
        await updateCategory(
          editingCategory._id || editingCategory.id,
          trimmedName
        );
        setNotice("Category updated successfully.");
      } else {
        await createCategory(trimmedName);
        setNotice("Category created successfully.");
      }

      resetForm();
      await loadCategories();
    } catch (err) {
      setError(err.message || "Unable to save category.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(category) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${category.name}"?`
    );

    if (!confirmed) return;

    setSaving(true);
    setError("");
    setNotice("");

    try {
      await deleteCategory(category._id || category.id);
      setNotice("Category deleted successfully.");

      if (
        (editingCategory?._id || editingCategory?.id) ===
        (category._id || category.id)
      ) {
        resetForm();
      }

      await loadCategories();
    } catch (err) {
      setError(err.message || "Unable to delete category.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className="topbar">
        <div>
          <p className="eyebrow">WORKSPACE / CATEGORIES</p>
          <h1>Category Management</h1>
        </div>

        <button
          type="button"
          className="button button-secondary"
          onClick={onBack}
        >
          ← Back to Dashboard
        </button>
      </header>

      <section className="category-management">
        <div className="section-heading">
          <div>
            <h2>Organize your work</h2>
            <p>Create categories to group related work.</p>
          </div>
          <span className="task-count">{categories.length} categories</span>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            <span>{error}</span>
            <button type="button" onClick={loadCategories}>
              Retry
            </button>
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

        <form className="category-form" onSubmit={handleSubmit}>
          <label htmlFor="category-name">Category name *</label>
          <div className="category-form-fields">
            <input
              id="category-name"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Work"
              maxLength={50}
              required
              disabled={saving}
            />
            <button
              type="submit"
              className="button button-primary"
              disabled={saving}
            >
              {saving
                ? "Saving..."
                : editingCategory
                  ? "Update Category"
                  : "Add Category"}
            </button>
            {editingCategory && (
              <button
                type="button"
                className="button button-secondary"
                onClick={resetForm}
                disabled={saving}
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        <div className="category-list" aria-live="polite">
          {loading ? (
            <div className="empty-state">Loading categories...</div>
          ) : error && categories.length === 0 ? null : categories.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">▦</div>
              <h3>No categories yet</h3>
              <p>Add a category to organize your work.</p>
            </div>
          ) : (
            categories.map((category) => (
              <article
                className="category-row"
                key={category._id || category.id}
              >
                <div className="category-name">
                  <span className="category-symbol" aria-hidden="true">
                    ▦
                  </span>
                  <strong>{category.name}</strong>
                </div>
                <div className="category-actions">
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => startEditing(category)}
                    disabled={saving}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="text-button delete-text"
                    onClick={() => handleDelete(category)}
                    disabled={saving}
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      </section>
    </>
  );
}
