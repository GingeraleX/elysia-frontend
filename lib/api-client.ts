interface ApiConfig {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  body?: any;
  timeout?: number;
}

export interface ApiErrorResponse {
  detail?: string;
  message?: string;
  status?: number;
}

export class ApiError extends Error {
  public status?: number;
  /** Parsed response body, when the server sent JSON. Lets callers read a
   *  machine-readable field (e.g. the account status on an auth 403) instead of
   *  matching on the localised message. */
  public data?: unknown;

  constructor(message: string, status?: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

import { host as _defaultHost } from "@/app/components/host";
import { appUrl, documentLocale } from "@/app/i18n/paths";
import { handleMockRequest } from "./mock-handlers";

export class ApiClient {
  private baseUrl: string;
  private defaultTimeout: number;
  private authToken: string | null = null;

  constructor(baseUrl?: string, timeout?: number) {
    // Proxy mode (Docker/nginx deploy): _defaultHost is "" (same-origin).
    // NEXT_PUBLIC_API_URL is a dev-only convenience var and must NOT override
    // proxy mode — otherwise the browser tries to call localhost:3000 directly.
    const IS_PROXY_MODE = process.env.NEXT_PUBLIC_PROXY_MODE === "true";
    this.baseUrl = baseUrl !== undefined
      ? baseUrl
      : IS_PROXY_MODE
        ? ""
        : (process.env.NEXT_PUBLIC_API_URL || process.env.NEXT_PUBLIC_BACKEND_URL || _defaultHost || "http://localhost:3000");
    this.defaultTimeout = timeout || parseInt(process.env.NEXT_PUBLIC_API_TIMEOUT || "10000");
    
    // Try to load token from localStorage on initialization
    if (typeof window !== 'undefined') {
      try {
        this.authToken = localStorage.getItem('auth_token');
      } catch (e) {
        // localStorage might not be available in some environments
      }
    }
  }

  setAuthToken(token: string | null) {
    this.authToken = token;
    if (token && typeof window !== 'undefined') {
      try {
        localStorage.setItem('auth_token', token);
      } catch (e) {
        // localStorage might not be available
      }
    }
  }

  getAuthToken(): string | null {
    return this.authToken;
  }

  clearAuthToken() {
    this.authToken = null;
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('auth_token');
        localStorage.removeItem('user_id');
        localStorage.removeItem('tenant_id');
        localStorage.removeItem('user_role');
      } catch (e) {
        // localStorage might not be available
      }
    }
  }

  async request<T>(endpoint: string, config: ApiConfig = {}): Promise<T> {
    const {
      method = 'GET',
      headers = {},
      body,
      timeout = this.defaultTimeout,
    } = config;

    // ── MOCK INTERCEPT (only active when NEXT_PUBLIC_MOCK_MODE=true) ──────────
    if (
      process.env.NEXT_PUBLIC_MOCK_MODE === "true" &&
      typeof window !== "undefined" &&
      localStorage.getItem("mockMode") === "true"
    ) {
      return handleMockRequest(endpoint, method, body) as Promise<T>;
    }
    // ─────────────────────────────────────────────────────────────────────────

    const url = `${this.baseUrl}${endpoint}`;
    
    const requestHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      ...headers,
    };

    // Add Accept-Language header based on user's locale preference
    if (typeof window !== 'undefined') {
      const storedLocale = localStorage.getItem('locale');
      if (storedLocale) {
        requestHeaders['Accept-Language'] = storedLocale === 'it' ? 'it-IT,it;q=0.9' : 'en-US,en;q=0.9';
      } else {
        // Fallback to browser language
        requestHeaders['Accept-Language'] = navigator.language || 'en-US';
      }
    }

    // Add Authorization header if token exists
    if (this.authToken) {
      requestHeaders['Authorization'] = `Bearer ${this.authToken}`;
    }

    const requestConfig: RequestInit = {
      method,
      headers: requestHeaders,
      signal: AbortSignal.timeout(timeout),
    };

    if (body && method !== 'GET') {
      requestConfig.body = JSON.stringify(body);
    }

    try {
      const response = await fetch(url, requestConfig);
      
      if (!response.ok) {
        const contentType = response.headers.get('content-type');
        let errorMessage = `HTTP ${response.status}`;
        let errorBody: unknown;
        
        try {
          if (contentType && contentType.includes('application/json')) {
            const errorData: ApiErrorResponse = await response.json();
            errorBody = errorData;
            // Try to extract message from various possible response formats
            errorMessage = errorData?.message || errorData?.detail || errorMessage;
          }
        } catch (parseError) {
          // If JSON parsing fails, use the status message
          console.warn('Failed to parse error response as JSON', parseError);
        }

        // Handle 401 Unauthorized
        if (response.status === 401) {
          // Only redirect if this is NOT a login/register attempt
          // Login/register endpoints should throw error for the form to handle
          const isAuthEndpoint = endpoint.includes('/auth/login') || endpoint.includes('/auth/register');
          
          if (!isAuthEndpoint) {
            // Token expired during normal operation - redirect to login.
            // The sign-in screen belongs to the workspace document, so this has
            // to carry the locale the expired session was being used in;
            // "/?page=login" now means the marketing page with a stray query.
            this.clearAuthToken();
            if (typeof window !== 'undefined') {
              window.location.href = appUrl(documentLocale(), 'login');
            }
          }
        }
        
        throw new ApiError(errorMessage, response.status, errorBody);
      }

      // Handle empty responses
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        return await response.json();
      }
      
      return response.text() as T;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      
      if (error instanceof Error) {
        if (error.name === 'TimeoutError') {
          throw new ApiError('Request timeout. Please try again.');
        }
        if (error.name === 'AbortError') {
          throw new ApiError('Request was cancelled.');
        }
        throw new ApiError(error.message);
      }
      
      throw new ApiError('An unexpected error occurred.');
    }
  }
}

// Create a default client instance
export const apiClient = new ApiClient();
