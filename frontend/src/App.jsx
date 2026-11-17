import { useState } from "react";
import "./App.css";

import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import { useAuth } from "./context/AuthContext";

function App() {
  const { isAuthenticated, initializing } = useAuth();
  const [showAuth, setShowAuth] = useState(false);
    // Wait until the previous session check is complete.
  if (initializing) {
    return (
      <div className="app">
        <p>Preparing your little space... 🎀</p>
      </div>
    );
  }

  // Logged-in users go directly to their dashboard.
  if (isAuthenticated) {
    return <Dashboard />;
  }

  // Show login and registration.
  if (showAuth) {
    return <AuthPage />;
  }

  return (
    <div className="app">
      <header className="navbar">
        <a href="/" className="brand">
          🎀 Bow & Bloom
        </a>

        <nav>
          <a href="#features">Features</a>
          <a href="#about">About</a>

          <button
            className="nav-button"
            onClick={() => setShowAuth(true)}
          >
            Get Started
          </button>
        </nav>
      </header>

      <main className="hero">
        <div className="hero-content">
          <p className="eyebrow">
            A LITTLE SPACE FOR YOUR BIG DREAMS
          </p>

          <h1>
            Make room for
            <br />
            <span>beautiful beginnings.</span>
          </h1>

          <p className="hero-description">
            Your dreams deserve a little organisation.
            Plan your days, nurture your goals, and celebrate
            every little accomplishment along the way.
          </p>

          <button
            className="primary-button"
            onClick={() => setShowAuth(true)}
          >
            Start your journey <span>♡</span>
          </button>

          <p className="small-note">
            Made with love, just for your everyday magic.
          </p>
        </div>

        <div className="hero-image">
          <div className="hero-decoration">🎀</div>
          <div className="hero-illustration">
            <span>🌷</span>
            <span>♡</span>
            <span>✿</span>
          </div>
        </div>
      </main>

      <section className="features" id="features">
        <p className="eyebrow">
          YOUR LITTLE PRODUCTIVITY CORNER
        </p>

        <h2>Small steps. Lovely progress.</h2>

        <div className="feature-grid">
          <article className="feature-card">
            <span>🎀</span>
            <h3>Organise your tasks</h3>
            <p>
              Keep your everyday responsibilities in one lovely place.
            </p>
          </article>

          <article className="feature-card">
            <span>🌷</span>
            <h3>Track your progress</h3>
            <p>
              Watch your little steps turn into meaningful achievements.
            </p>
          </article>

          <article className="feature-card">
            <span>✨</span>
            <h3>Make time for you</h3>
            <p>
              Create space for the goals and dreams that matter.
            </p>
          </article>
        </div>
      </section>

      <section className="about" id="about">
        <p className="eyebrow">A LITTLE REMINDER</p>
        <h2>You don't have to bloom all at once.</h2>
        <p>
          Every small step counts. Bow & Bloom is here to
          help you organise your days, celebrate progress,
          and make room for everything you dream of.
        </p>

        <button
          className="primary-button"
          onClick={() => setShowAuth(true)}
        >
          Let's get started ♡
        </button>
      </section>

      <footer>
        <p>Bow & Bloom ♡ A little space for your big dreams.</p>
      </footer>
    </div>
  );
}

export default App;
