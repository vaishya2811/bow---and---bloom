
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

let currentAccessToken = null;
let refreshPromise = null;
let onTokenRefresh = null;

// Keep the access token synchronized with React.
export function setAccessToken(token) {
  currentAccessToken = token;
}

// Register a callback to update AuthContext.
export function setTokenRefreshCallback(callback) {
  onTokenRefresh = callback;
}

// Request a new access token using the refresh cookie.
export async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/auth/refresh`,
          {
            method: "POST",
            credentials: "include",
          }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            data.detail || "Session refresh failed."
          );
        }

        currentAccessToken = data.access_token;

        onTokenRefresh?.(data.access_token);

        return data.access_token;
      } catch (error) {
        currentAccessToken = null;
        onTokenRefresh?.(null);
        throw error;
      }
    })();

    try {
      return await refreshPromise;
    } finally {
      refreshPromise = null;
    }
  }

  return refreshPromise;
}

// Common API request function.
export async function apiRequest(
  endpoint,
  options = {},
  token = null
) {
  const excludedEndpoints = [
    "/auth/login",
    "/auth/register",
    "/auth/refresh",
    "/auth/logout",
  ];

  const shouldRefresh = !excludedEndpoints.includes(endpoint);

  const request = async (accessToken) => {
    const headers = {
      "Content-Type": "application/json",
      ...options.headers,
    };

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    } else {
      delete headers.Authorization;
    }

    return fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
      credentials: "include",
    });
  };

  let accessToken = token || currentAccessToken;

  let response = await request(accessToken);

  // If an authenticated request fails because its access
  // token expired, refresh and retry it once.
  if (
    response.status === 401 &&
    accessToken &&
    shouldRefresh
  ) {
    try {
      accessToken = await refreshAccessToken();
      response = await request(accessToken);
    } catch {
      throw new Error("Your session has expired. Please log in again.");
    }
  }

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.detail || "Something went wrong. Please try again."
    );
  }

  return data;
}
