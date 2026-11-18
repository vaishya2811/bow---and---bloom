
import { useMemo } from "react";
import "./Analytics.css";

function getDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function Analytics({ tasks, loading }) {
  const analytics = useMemo(() => {
    const total = tasks.length;

    const completedTasks = tasks.filter(
      (task) => task.status === "COMPLETED"
    );

    const pendingTasks = tasks.filter(
      (task) => task.status === "PENDING"
    );

    const inProgressTasks = tasks.filter(
      (task) => task.status === "IN_PROGRESS"
    );

    const completionRate = total
      ? Math.round((completedTasks.length / total) * 100)
      : 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const overdueTasks = tasks.filter((task) => {
      if (!task.due_date || task.status === "COMPLETED") {
        return false;
      }

      const dueDate = new Date(task.due_date);
      dueDate.setHours(0, 0, 0, 0);

      return dueDate < today;
    });

    const nextWeek = new Date(today);
    nextWeek.setDate(nextWeek.getDate() + 7);

    const upcomingTasks = tasks.filter((task) => {
      if (!task.due_date || task.status === "COMPLETED") {
        return false;
      }

      const dueDate = new Date(task.due_date);
      dueDate.setHours(0, 0, 0, 0);

      return dueDate >= today && dueDate <= nextWeek;
    });

    const weeklyActivity = Array.from(
      { length: 7 },
      (_, index) => {
        const date = new Date(today);
        date.setDate(today.getDate() - (6 - index));

        const dateKey = getDateKey(date);

        const count = completedTasks.filter((task) => {
          if (!task.completed_at) return false;

          const completedDate = new Date(task.completed_at);

          return getDateKey(completedDate) === dateKey;
        }).length;

        return {
          dateKey,
          day: date.toLocaleDateString("en-US", {
            weekday: "short",
          }),
          count,
        };
      }
    );

    const mostProductiveDay = weeklyActivity.reduce(
      (best, current) =>
        current.count > best.count ? current : best,
      weeklyActivity[0]
    );

    return {
      total,
      completed: completedTasks.length,
      pending: pendingTasks.length,
      inProgress: inProgressTasks.length,
      completionRate,
      overdue: overdueTasks.length,
      upcoming: upcomingTasks.length,
      weeklyActivity,
      mostProductiveDay,
    };
  }, [tasks]);

  const maxWeeklyCount = Math.max(
    ...analytics.weeklyActivity.map((day) => day.count),
    1
  );

  const statusData = [
    {
      label: "Completed",
      count: analytics.completed,
      className: "completed",
      icon: "✨",
    },
    {
      label: "In Progress",
      count: analytics.inProgress,
      className: "in-progress",
      icon: "🦢",
    },
    {
      label: "Pending",
      count: analytics.pending,
      className: "pending",
      icon: "🌸",
    },
  ];

  if (loading) {
    return (
      <div className="analytics-loading">
        Gathering your productivity insights... ♡
      </div>
    );
  }

  return (
    <section className="analytics-page">
      <div className="analytics-heading">
        <div>
          <p className="analytics-eyebrow">
            YOUR PROGRESS AT A GLANCE
          </p>

          <h2>Your Productivity Insights ✨</h2>

          <p>
            Every completed task is a little achievement worth celebrating.
          </p>
        </div>

        <span className="analytics-decoration">✿</span>
      </div>

      {analytics.total === 0 ? (
        <div className="analytics-empty">
          <span>🌷</span>
          <h3>Your journey starts here!</h3>
          <p>
            Create your first task to see your productivity insights.
          </p>
        </div>
      ) : (
        <>
          <div className="analytics-stat-grid">
            <article className="analytics-stat-card">
              <span className="analytics-stat-icon">🎀</span>
              <p>Total Tasks</p>
              <h3>{analytics.total}</h3>
              <span className="analytics-stat-note">
                All your created goals
              </span>
            </article>

            <article className="analytics-stat-card">
              <span className="analytics-stat-icon">✨</span>
              <p>Completed</p>
              <h3>{analytics.completed}</h3>
              <span className="analytics-stat-note">
                Goals you've achieved
              </span>
            </article>

            <article className="analytics-stat-card">
              <span className="analytics-stat-icon">🌸</span>
              <p>Pending</p>
              <h3>{analytics.pending}</h3>
              <span className="analytics-stat-note">
                Waiting for your attention
              </span>
            </article>

            <article className="analytics-stat-card">
              <span className="analytics-stat-icon">🦢</span>
              <p>In Progress</p>
              <h3>{analytics.inProgress}</h3>
              <span className="analytics-stat-note">
                Currently underway
              </span>
            </article>
          </div>

          <div className="analytics-main-grid">
            <article className="analytics-card completion-card">
              <div className="analytics-card-heading">
                <div>
                  <h3>Overall Completion</h3>
                  <p>Your progress across all tasks</p>
                </div>

                <span>♡</span>
              </div>

              <div className="completion-content">
                <div
                  className="completion-circle"
                  style={{
                    "--completion": `${analytics.completionRate}%`,
                  }}
                >
                  <div className="completion-circle-inner">
                    <strong>{analytics.completionRate}%</strong>
                    <span>Completed</span>
                  </div>
                </div>

                <div className="completion-description">
                  <h4>
                    {analytics.completionRate === 100
                      ? "Everything is complete!"
                      : analytics.completionRate >= 70
                        ? "Wonderful progress!"
                        : analytics.completionRate >= 40
                          ? "You're getting there!"
                          : "Every step counts!"}
                  </h4>

                  <p>
                    You've completed {analytics.completed} out of{" "}
                    {analytics.total} tasks.
                  </p>
                </div>
              </div>
            </article>

            <article className="analytics-card">
              <div className="analytics-card-heading">
                <div>
                  <h3>Task Distribution</h3>
                  <p>How your tasks are organised</p>
                </div>

                <span>✿</span>
              </div>

              <div className="status-breakdown">
                {statusData.map((item) => {
                  const percentage = analytics.total
                    ? Math.round(
                        (item.count / analytics.total) * 100
                      )
                    : 0;

                  return (
                    <div
                      className="status-breakdown-item"
                      key={item.label}
                    >
                      <div className="status-breakdown-heading">
                        <span>
                          {item.icon} {item.label}
                        </span>

                        <strong>
                          {item.count} ({percentage}%)
                        </strong>
                      </div>

                      <div className="status-progress-track">
                        <div
                          className={`status-progress-fill ${item.className}`}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          </div>

          <article className="analytics-card weekly-card">
            <div className="analytics-card-heading">
              <div>
                <h3>Weekly Productivity 🌷</h3>
                <p>
                  Tasks completed during the last seven days
                </p>
              </div>

              <span>📅</span>
            </div>

            <div className="weekly-chart">
              {analytics.weeklyActivity.map((day) => {
                const height = day.count
                  ? Math.max(
                      (day.count / maxWeeklyCount) * 100,
                      8
                    )
                  : 0;

                return (
                  <div className="weekly-chart-column" key={day.dateKey}>
                    <span className="weekly-chart-value">
                      {day.count}
                    </span>

                    <div className="weekly-chart-bar-area">
                      <div
                        className="weekly-chart-bar"
                        style={{ height: `${height}%` }}
                        title={`${day.count} tasks completed`}
                      />
                    </div>

                    <span className="weekly-chart-day">
                      {day.day}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="weekly-chart-footnote">
              {analytics.mostProductiveDay.count > 0
                ? `Your most productive day this week was ${analytics.mostProductiveDay.day}.`
                : "Complete a task to start building your weekly productivity history."}
            </p>
          </article>

          <div className="analytics-insight-grid">
            <article className="analytics-insight-card overdue-insight">
              <span>⏰</span>
              <div>
                <p>Overdue Tasks</p>
                <h3>{analytics.overdue}</h3>
                <small>Tasks past their due date</small>
              </div>
            </article>

            <article className="analytics-insight-card upcoming-insight">
              <span>🌼</span>
              <div>
                <p>Upcoming Tasks</p>
                <h3>{analytics.upcoming}</h3>
                <small>Due within the next seven days</small>
              </div>
            </article>
          </div>
        </>
      )}
    </section>
  );
}

export default Analytics;
