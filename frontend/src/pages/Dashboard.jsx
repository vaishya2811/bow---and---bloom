
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import "./Dashboard.css";

const STATUS_OPTIONS = ["PENDING", "IN_PROGRESS", "COMPLETED"];

function Dashboard() {
  const { user, token, logout } = useAuth();

  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadTasks() {
    setLoading(true);
    setError("");

    try {
      const data = await apiRequest("/tasks/", {}, token);
      setTasks(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTasks();
  }, [token]);

  async function handleSubmit(event) {
    event.preventDefault();

    if (!title.trim()) {
      setError("Please enter a task title.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      if (editingId) {
        await apiRequest(
          `/tasks/${editingId}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              title: title.trim(),
              description: description.trim() || null,
            }),
          },
          token
        );
      } else {
        await apiRequest(
          "/tasks/",
          {
            method: "POST",
            body: JSON.stringify({
              title: title.trim(),
              description: description.trim() || null,
            }),
          },
          token
        );
      }

      setTitle("");
      setDescription("");
      setEditingId(null);

      await loadTasks();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(task, newStatus) {
    try {
      setError("");

      await apiRequest(
        `/tasks/${task.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: newStatus }),
        },
        token
      );

      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteTask(taskId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    try {
      setError("");

      await apiRequest(
        `/tasks/${taskId}`,
        { method: "DELETE" },
        token
      );

      await loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  function editTask(task) {
    setEditingId(task.id);
    setTitle(task.title);
    setDescription(task.description || "");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchesStatus =
        filter === "ALL" || task.status === filter;

      const matchesSearch =
        task.title.toLowerCase().includes(search.toLowerCase());

      return matchesStatus && matchesSearch;
    });
  }, [tasks, filter, search]);

  const completed = tasks.filter(
    (task) => task.status === "COMPLETED"
  ).length;

  const pending = tasks.filter(
    (task) => task.status === "PENDING"
  ).length;

  const inProgress = tasks.filter(
    (task) => task.status === "IN_PROGRESS"
  ).length;

  const stats = [
    { label: "Total Tasks", value: tasks.length, icon: "🎀" },
    { label: "Pending", value: pending, icon: "🌸" },
    { label: "In Progress", value: inProgress, icon: "🦢" },
    { label: "Completed", value: completed, icon: "✨" },
  ];

  return (
    <main className="dashboard-page">
      <header className="dashboard-navbar">
        <a href="/" className="dashboard-brand">
          🎀 Bow & Bloom
        </a>

        <div className="dashboard-user">
          <span>Welcome, {user?.display_name || "Bloom"} ♡</span>
          <button onClick={logout}>Logout</button>
        </div>
      </header>

      <section className="dashboard-content">
        <div className="dashboard-heading">
          <div>
            <p className="dashboard-eyebrow">
              YOUR LITTLE PRODUCTIVITY SPACE
            </p>

            <h1>
              Hello, {user?.display_name || "beautiful"}! 🌷
            </h1>

            <p>
              Every little step brings you closer to your dreams.
            </p>
          </div>

          <div className="dashboard-flower">✿</div>
        </div>

        {/* Statistics */}
        <section className="stats-grid">
          {stats.map((stat) => (
            <article className="stat-card" key={stat.label}>
              <span>{stat.icon}</span>
              <div>
                <p>{stat.label}</p>
                <h2>{stat.value}</h2>
              </div>
            </article>
          ))}
        </section>

        {/* Task Form */}
        <section className="task-form-card">
          <div className="section-heading">
            <h2>
              {editingId ? "Edit your task ♡" : "A new little goal 🎀"}
            </h2>
            <p>Write down something you want to accomplish.</p>
          </div>

          <form onSubmit={handleSubmit} className="task-form">
            <input
              type="text"
              placeholder="What would you like to do?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              required
            />

            <textarea
              placeholder="Add a little description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />

            <div className="task-form-actions">
              <button type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update task ♡"
                    : "Add to my list ♡"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="cancel-button"
                  onClick={() => {
                    setEditingId(null);
                    setTitle("");
                    setDescription("");
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        {/* Task List */}
        <section className="task-list-section">
          <div className="section-heading">
            <h2>My little to-do list 🌷</h2>
            <p>Your goals, one step at a time.</p>
          </div>

          <div className="task-controls">
            <input
              type="search"
              placeholder="Search your tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="ALL">All tasks</option>
              <option value="PENDING">Pending</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>
          </div>

          {error && <p className="dashboard-error">{error}</p>}

          {loading ? (
            <p className="empty-state">Gathering your little goals... ♡</p>
          ) : filteredTasks.length === 0 ? (
            <div className="empty-state">
              <span>🌸</span>
              <h3>No tasks found</h3>
              <p>Let's add something lovely to your list!</p>
            </div>
          ) : (
            <div className="task-list">
              {filteredTasks.map((task) => (
                <article className="task-item" key={task.id}>
                  <div className="task-details">
                    <h3>{task.title}</h3>

                    {task.description && (
                      <p>{task.description}</p>
                    )}

                    <span className={`status-label ${task.status.toLowerCase()}`}>
                      {task.status.replace("_", " ")}
                    </span>
                  </div>

                  <div className="task-actions">
                    <select
                      aria-label={`Status for ${task.title}`}
                      value={task.status}
                      onChange={(e) =>
                        changeStatus(task, e.target.value)
                      }
                    >
                      {STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status.replace("_", " ")}
                        </option>
                      ))}
                    </select>

                    <button onClick={() => editTask(task)}>
                      Edit
                    </button>

                    <button
                      className="delete-button"
                      onClick={() => deleteTask(task.id)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </section>

      <footer className="dashboard-footer">
        Made with love, for your everyday magic ♡
      </footer>
    </main>
  );
}

export default Dashboard;
