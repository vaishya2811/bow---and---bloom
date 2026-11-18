
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const REQUEST_TIMEOUT = 10000;

let currentAccessToken = null;
let refreshPromise = null;
let onTokenRefresh = null;

// Abort requests that take longer than the configured timeout.
async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();

  const timeoutId = setTimeout(() => {
    controller.abort();
  }, REQUEST_TIMEOUT);

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(
        "Request timed out. Please check your connection and try again."
      );
    }

    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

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
        const response = await fetchWithTimeout(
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

    return fetchWithTimeout(
      `${API_BASE_URL}${endpoint}`,
      {
        ...options,
        headers,
        credentials: "include",
      }
    );
  };

  let accessToken = token || currentAccessToken;

  let response = await request(accessToken);

  // Refresh an expired access token and retry once.
  if (
    response.status === 401 &&
    accessToken &&
    shouldRefresh
  ) {
    try {
      accessToken = await refreshAccessToken();
      response = await request(accessToken);
    } catch {
      throw new Error(
        "Your session has expired. Please log in again."
      );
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
