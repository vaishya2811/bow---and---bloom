
import { useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import Analytics from "./Analytics";
import AIChat from "./AIChat";
import "./Dashboard.css";
import "./DashboardNavigation.css";

const STATUS_OPTIONS = ["PENDING", "IN_PROGRESS", "COMPLETED"];

const KANBAN_COLUMNS = [
  {
    status: "PENDING",
    title: "To Do",
    icon: "🌸",
    description: "Little steps start here",
  },
  {
    status: "IN_PROGRESS",
    title: "In Progress",
    icon: "🦢",
    description: "You're making progress",
  },
  {
    status: "COMPLETED",
    title: "Completed",
    icon: "✨",
    description: "Look how far you've come!",
  },
];

function formatDateForInput(dateValue) {
  if (!dateValue) return "";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "";

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function Dashboard() {
  const { user, token, logout } = useAuth();

  const [activeView, setActiveView] = useState("tasks");

  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState(null);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverStatus, setDragOverStatus] = useState(null);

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

    const formattedDueDate = dueDate
      ? new Date(`${dueDate}T23:59:59`).toISOString()
      : null;

    try {
      const taskData = {
        title: title.trim(),
        description: description.trim() || null,
        due_date: formattedDueDate,
      };

      if (editingId) {
        await apiRequest(
          `/tasks/${editingId}`,
          {
            method: "PATCH",
            body: JSON.stringify(taskData),
          },
          token
        );
      } else {
        await apiRequest(
          "/tasks/",
          {
            method: "POST",
            body: JSON.stringify(taskData),
          },
          token
        );
      }

      setTitle("");
      setDescription("");
      setDueDate("");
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

  function handleDragStart(event, task) {
    setDraggedTaskId(task.id);

    event.dataTransfer.setData("text/plain", String(task.id));
    event.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(event, status) {
    event.preventDefault();

    event.dataTransfer.dropEffect = "move";
    setDragOverStatus(status);
  }

  async function handleDrop(event, newStatus) {
    event.preventDefault();

    const taskId = Number(
      event.dataTransfer.getData("text/plain")
    );

    const task = tasks.find((item) => item.id === taskId);

    setDragOverStatus(null);
    setDraggedTaskId(null);

    if (!task || task.status === newStatus) {
      return;
    }

    await changeStatus(task, newStatus);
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
    setDueDate(formatDateForInput(task.due_date));

    setActiveView("tasks");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function cancelEditing() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setDueDate("");
    setError("");
  }

  const filteredTasks = useMemo(() => {
    return tasks.filter((task) =>
      task.title.toLowerCase().includes(search.toLowerCase())
    );
  }, [tasks, search]);

  const tasksByStatus = useMemo(() => {
    return {
      PENDING: filteredTasks.filter(
        (task) => task.status === "PENDING"
      ),
      IN_PROGRESS: filteredTasks.filter(
        (task) => task.status === "IN_PROGRESS"
      ),
      COMPLETED: filteredTasks.filter(
        (task) => task.status === "COMPLETED"
      ),
    };
  }, [filteredTasks]);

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
          <span>
            Welcome, {user?.display_name || "Bloom"} ♡
          </span>

          <button onClick={logout}>Logout</button>
        </div>
      </header>

      <nav className="dashboard-navigation">
        <div className="dashboard-navigation-inner">
          <button
            type="button"
            className={`dashboard-nav-link ${
              activeView === "tasks" ? "active" : ""
            }`}
            onClick={() => setActiveView("tasks")}
          >
            <span>🎀</span> My Tasks
          </button>

          <button
            type="button"
            className={`dashboard-nav-link ${
              activeView === "analytics" ? "active" : ""
            }`}
            onClick={() => setActiveView("analytics")}
          >
            <span>📊</span> Analytics
          </button>

          <button
            type="button"
            className={`dashboard-nav-link ${
              activeView === "ai" ? "active" : ""
            }`}
            onClick={() => setActiveView("ai")}
          >
            <span>✧</span> Bloom AI
          </button>
        </div>
      </nav>

      <section className="dashboard-content">
        {activeView !== "ai" && (
          <div className="dashboard-heading">
            <div>
              <p className="dashboard-eyebrow">
                YOUR LITTLE PRODUCTIVITY SPACE
              </p>

              <h1>
                Hello, {user?.display_name || "Bloom"}! 🌷
              </h1>

              <p>
                Every little step brings you closer to your dreams.
              </p>
            </div>

            <div className="dashboard-flower">✿</div>
          </div>
        )}

        {activeView === "tasks" && (
          <>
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

            <section className="task-form-card">
              <div className="section-heading">
                <h2>
                  {editingId
                    ? "Edit your task ♡"
                    : "A new little goal 🎀"}
                </h2>

                <p>
                  Write down something you want to accomplish.
                </p>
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

                <div className="due-date-field">
                  <label htmlFor="task-due-date">
                    Due date ♡
                  </label>

                  <input
                    id="task-due-date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />

                  {dueDate && (
                    <button
                      type="button"
                      className="cancel-button"
                      onClick={() => setDueDate("")}
                    >
                      Clear date
                    </button>
                  )}
                </div>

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
                      onClick={cancelEditing}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </section>

            <section className="task-list-section">
              <div className="section-heading">
                <h2>My little task board 🌷</h2>
                <p>
                  Organise your goals, one little step at a time.
                </p>
              </div>

              <div className="task-controls">
                <input
                  type="search"
                  placeholder="Search your tasks..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {error && (
                <p className="dashboard-error">{error}</p>
              )}

              {loading ? (
                <p className="empty-state">
                  Gathering your little goals... ♡
                </p>
              ) : (
                <div className="kanban-board">
                  {KANBAN_COLUMNS.map((column) => {
                    const columnTasks = tasksByStatus[column.status];

                    return (
                      <section
                        className={`kanban-column ${column.status.toLowerCase()} ${
                          dragOverStatus === column.status
                            ? "drag-over"
                            : ""
                        }`}
                        key={column.status}
                        onDragOver={(event) =>
                          handleDragOver(event, column.status)
                        }
                        onDrop={(event) =>
                          handleDrop(event, column.status)
                        }
                        onDragLeave={() =>
                          setDragOverStatus(null)
                        }
                      >
                        <div className="kanban-column-heading">
                          <div>
                            <h3>
                              {column.icon} {column.title}
                            </h3>

                            <p>{column.description}</p>
                          </div>

                          <span className="kanban-count">
                            {columnTasks.length}
                          </span>
                        </div>

                        <div className="kanban-task-list">
                          {columnTasks.length === 0 ? (
                            <div className="kanban-empty">
                              <span>♡</span>
                              <p>No tasks here yet</p>
                            </div>
                          ) : (
                            columnTasks.map((task) => (
                              <article
                                className={`kanban-task-card ${
                                  draggedTaskId === task.id
                                    ? "dragging"
                                    : ""
                                }`}
                                key={task.id}
                                draggable={true}
                                onDragStart={(event) =>
                                  handleDragStart(event, task)
                                }
                                onDragEnd={() => {
                                  setDraggedTaskId(null);
                                  setDragOverStatus(null);
                                }}
                              >
                                <div className="kanban-task-details">
                                  <h4>{task.title}</h4>

                                  {task.description && (
                                    <p>{task.description}</p>
                                  )}

                                  {task.due_date && (
                                    <p className="task-due-date">
                                      <span>📅</span>{" "}
                                      Due:{" "}
                                      {new Date(
                                        task.due_date
                                      ).toLocaleDateString()}
                                    </p>
                                  )}
                                </div>

                                <div className="kanban-task-actions">
                                  <select
                                    aria-label={`Move ${task.title} to another status`}
                                    value={task.status}
                                    onChange={(e) =>
                                      changeStatus(
                                        task,
                                        e.target.value
                                      )
                                    }
                                  >
                                    {STATUS_OPTIONS.map((status) => (
                                      <option
                                        key={status}
                                        value={status}
                                      >
                                        {status.replace("_", " ")}
                                      </option>
                                    ))}
                                  </select>

                                  <div className="kanban-buttons">
                                    <button
                                      type="button"
                                      onClick={() => editTask(task)}
                                    >
                                      Edit
                                    </button>

                                    <button
                                      type="button"
                                      className="delete-button"
                                      onClick={() =>
                                        deleteTask(task.id)
                                      }
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                              </article>
                            ))
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {activeView === "analytics" && (
          <Analytics tasks={tasks} loading={loading} />
        )}

        <AIChat token={token} hidden={activeView !== "ai"} />
      </section>

      <footer className="dashboard-footer">
        Made with love, for your everyday magic ♡
      </footer>
    </main>
  );
}

export default Dashboard;


