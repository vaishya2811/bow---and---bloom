

import { useEffect, useState } from "react";
import {
  validateField,
  validateAuthForm,
} from "../utils/validation";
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

  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const googleLoginUrl = `${
    import.meta.env.VITE_API_BASE_URL
  }/auth/google/login`;

  // Handle OAuth callback errors
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    if (params.has("oauth_error")) {
      setError("Google sign-in failed. Please try again.");
      window.history.replaceState(
        {},
        document.title,
        window.location.pathname
      );
    }
  }, []);

  // Validate a field when the user leaves it
  function handleBlur(event) {
    const { name, value } = event.target;

    setTouched((prev) => ({
      ...prev,
      [name]: true,
    }));

    const fieldError = validateField(
      name,
      value,
      isRegister
    );

    setErrors((prev) => ({
      ...prev,
      [name]: fieldError,
    }));
  }

  // Handle input changes and clear corrected errors
  function handleChange(event, setter) {
    const { name, value } = event.target;

    setter(value);

    if (touched[name]) {
      const fieldError = validateField(
        name,
        value,
        isRegister
      );

      setErrors((prev) => ({
        ...prev,
        [name]: fieldError,
      }));
    }

    setError("");
    setMessage("");
  }

  // Handle form submission
  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    const formData = {
      displayName,
      email,
      password,
    };

    const validationErrors = validateAuthForm(
      formData,
      isRegister
    );

    setErrors(validationErrors);

    setTouched({
      displayName: true,
      email: true,
      password: true,
    });

    const hasErrors = Object.values(
      validationErrors
    ).some((fieldError) => fieldError !== "");

    if (hasErrors) {
      return;
    }

    try {
      if (isRegister) {
        await register({
          display_name: displayName.trim(),
          email: email.trim(),
          password,
        });

        setMessage(
          "Your account is ready! Please sign in."
        );

        setIsRegister(false);
        setPassword("");
        setErrors({});
        setTouched({});
      } else {
        await login(email.trim(), password);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  // Switch between login and registration
  function handleAuthSwitch() {
    setIsRegister((prev) => !prev);

    setError("");
    setMessage("");
    setErrors({});
    setTouched({});
  }

  return (
    <main className="auth-page">
      <div className="auth-decoration decoration-one">
        🎀
      </div>

      <div className="auth-decoration decoration-two">
        ✿
      </div>

      <section className="auth-card">
        <a href="/" className="auth-brand">
          🎀 Bow & Bloom
        </a>

        <p className="auth-eyebrow">
          YOUR LITTLE CORNER OF HAPPINESS
        </p>

        <h1>
          {isRegister
            ? "A new beginning"
            : "Welcome back"}
          <span> ♡</span>
        </h1>

        <p className="auth-subtitle">
          {isRegister
            ? "Let's create a little space for your dreams."
            : "Your dreams are waiting. Let's make today count."}
        </p>

        <form onSubmit={handleSubmit} noValidate>
          {/* Display Name */}
          {isRegister && (
            <div className="form-group">
              <label htmlFor="displayName">
                Your name
              </label>

              <input
                id="displayName"
                name="displayName"
                type="text"
                placeholder="What should we call you?"
                value={displayName}
                onChange={(e) =>
                  handleChange(e, setDisplayName)
                }
                onBlur={handleBlur}
                maxLength={100}
                required
                aria-invalid={Boolean(errors.displayName)}
                aria-describedby={
                  errors.displayName
                    ? "displayName-error"
                    : undefined
                }
              />

              {touched.displayName &&
                errors.displayName && (
                  <p
                    id="displayName-error"
                    className="field-error"
                    role="alert"
                  >
                    {errors.displayName}
                  </p>
                )}
            </div>
          )}

          {/* Email */}
          <div className="form-group">
            <label htmlFor="email">
              Email address
            </label>

            <input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) =>
                handleChange(e, setEmail)
              }
              onBlur={handleBlur}
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={
                errors.email ? "email-error" : undefined
              }
            />

            {touched.email && errors.email && (
              <p
                id="email-error"
                className="field-error"
                role="alert"
              >
                {errors.email}
              </p>
            )}
          </div>

          {/* Password */}
          <div className="form-group">
            <label htmlFor="password">
              Password
            </label>

            <input
              id="password"
              name="password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) =>
                handleChange(e, setPassword)
              }
              onBlur={handleBlur}
              maxLength={128}
              required
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password
                  ? "password-error"
                  : undefined
              }
            />

            {touched.password && errors.password && (
              <p
                id="password-error"
                className="field-error"
                role="alert"
              >
                {errors.password}
              </p>
            )}
          </div>

          {/* API Error */}
          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          {/* Success Message */}
          {message && (
            <p className="auth-success" role="status">
              {message}
            </p>
          )}

          {/* Submit Button */}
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

        {/* Google Sign-in - Login Mode Only */}
        {!isRegister && (
          <div className="oauth-section">
            <div className="oauth-divider">
              <span>OR</span>
            </div>

            <button
              type="button"
              className="google-login"
              onClick={() => {
                window.location.href = googleLoginUrl;
              }}
            >
              <span className="google-icon">G</span>
              Continue with Google
            </button>
          </div>
        )}

        {/* Switch Authentication Mode */}
        <p className="auth-switch">
          {isRegister
            ? "Already have an account?"
            : "New to Bow & Bloom?"}

          <button
            type="button"
            onClick={handleAuthSwitch}
          >
            {isRegister
              ? "Sign in"
              : "Create an account"}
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
