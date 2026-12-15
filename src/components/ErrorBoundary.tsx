import { Component, type ReactNode } from "react";
import { ConvexError } from "convex/values";

const TOKEN_KEY = "nso_session_token"; // keep in sync with lib/auth-context.tsx

// Data queries throw UNAUTHORIZED / ACCOUNT_DEACTIVATED when the session is
// replaced (signed in elsewhere), expires or the account is switched off.
// Without this boundary React would unmount the whole app (blank page).
// Instead: drop the dead token and reload, which lands on the login page.
function isSessionError(error: unknown): boolean {
  const text =
    error instanceof ConvexError
      ? String(error.data)
      : error instanceof Error
        ? error.message
        : "";
  return text.includes("UNAUTHORIZED") || text.includes("ACCOUNT_DEACTIVATED");
}

export default class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    if (isSessionError(error)) {
      localStorage.removeItem(TOKEN_KEY);
      window.location.reload();
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="min-h-dvh flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-sm text-gray-500 mb-4">Something went wrong. Please reload the page.</p>
          <button className="btn-primary" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}
