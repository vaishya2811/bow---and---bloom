
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import "./AuthPage.css";

function AuthPage() {
  const { login, register, loading } = useAuth();

  const [isRegister, setIsRegister] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      if (isRegister) {
        await register({
          display_name: displayName,
          email,
          password,
        });

        setMessage("Your account is ready! Please sign in.");
        setIsRegister(false);
        setPassword("");
      } else {
        await login(email, password);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-decoration decoration-one">🎀</div>
      <div className="auth-decoration decoration-two">✿</div>

      <section className="auth-card">
        <a href="/" className="auth-brand">
          🎀 Bow & Bloom
        </a>

        <p className="auth-eyebrow">
          YOUR LITTLE CORNER OF HAPPINESS
        </p>

        <h1>
          {isRegister ? "A new beginning" : "Welcome back"}
          <span> ♡</span>
        </h1>

        <p className="auth-subtitle">
          {isRegister
            ? "Let's create a little space for your dreams."
            : "Your dreams are waiting. Let's make today count."}
        </p>

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <div className="form-group">
              <label htmlFor="displayName">Your name</label>
              <input
                id="displayName"
                type="text"
                placeholder="What should we call you?"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                minLength={2}
                maxLength={100}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={isRegister ? 8 : undefined}
              maxLength={128}
              required
            />
          </div>

          {error && <p className="auth-error">{error}</p>}
          {message && <p className="auth-success">{message}</p>}

          <button
            type="submit"
            className="auth-submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isRegister
                ? "Create my account ♡"
                : "Sign in ♡"}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister
            ? "Already have an account?"
            : "New to Bow & Bloom?"}

          <button
            type="button"
            onClick={() => {
              setIsRegister(!isRegister);
              setError("");
              setMessage("");
            }}
          >
            {isRegister ? "Sign in" : "Create an account"}
          </button>
        </p>

        <p className="auth-footer">
          Made with love, for your everyday magic ✿
        </p>
      </section>
    </main>
  );
}

export default AuthPage;
