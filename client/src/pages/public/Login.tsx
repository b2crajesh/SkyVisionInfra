import { AxiosError } from "axios";
import { useState, type FormEvent } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import PublicLayout from "../../components/PublicLayout";
import Card from "../../components/ui/Card";
import FormField from "../../components/FormField";
import Button from "../../components/ui/Button";
import AnimatedIcon from "../../components/AnimatedIcon";
import { useAuth } from "../../lib/auth-context";
import type { Role } from "../../lib/types";

interface LocationState {
  from?: { pathname: string };
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [userId, setUserId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(userId, password);
      const state = location.state as LocationState | null;
      const redirectPath = state?.from?.pathname;
      const defaultPath: Record<Role, string> = {
        admin: "/admin",
        member: "/member",
      };
      navigate(redirectPath ?? defaultPath[user.role], { replace: true });
    } catch (err) {
      const status = err instanceof AxiosError ? err.response?.status : undefined;
      const contentType =
        err instanceof AxiosError ? err.response?.headers["content-type"] : undefined;
      const isUnexpectedResponse =
        err instanceof Error && err.message.startsWith("The sign-in service returned");
      const reason = isUnexpectedResponse
        ? "unexpected_response"
        : status === 401
          ? "authentication_rejected"
          : err instanceof AxiosError && !err.response
            ? "network_error"
            : err instanceof AxiosError
              ? "http_error"
              : "unexpected_error";

      // Do not log credentials, user IDs, response bodies, or raw request errors.
      console.error("[login] Sign-in failed", {
        reason,
        status,
        contentType: typeof contentType === "string" ? contentType : undefined,
      });

      if (status === 401) {
        setError("Invalid user ID or password. Please try again.");
      } else if (isUnexpectedResponse) {
        setError("The sign-in service returned an unexpected response. Please contact support.");
      } else if (err instanceof AxiosError && !err.response) {
        setError("Unable to reach the sign-in service. Check your connection and try again.");
      } else if (status !== undefined && status >= 500) {
        setError("The sign-in service is temporarily unavailable. Please try again later.");
      } else {
        setError("Unable to sign in. Please try again or contact support.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <section className="mx-auto flex max-w-md flex-col justify-center px-4 py-20 sm:px-6">
        <Card>
          <h1 className="mb-1 text-2xl font-bold text-navy">Associate & Admin Login</h1>
          <p className="mb-6 text-sm text-charcoal/60">
            Sign in with the credentials provided by our admin team.
          </p>
          <form onSubmit={handleSubmit} noValidate>
            <FormField
              label="User ID"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              autoComplete="username"
            />
            <FormField label="Password" id="login-password">
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 pr-16 text-sm text-navy shadow-sm transition placeholder:text-charcoal/40 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/20"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute inset-y-0 right-3 my-auto flex h-fit items-center gap-1 text-xs font-semibold text-gold hover:text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                >
                  <AnimatedIcon name="unlock" active={showPassword} className="h-4 w-4" />
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </FormField>
            {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? "Signing in..." : "Sign In"}
            </Button>
          </form>
          <div className="mt-4 flex justify-between text-xs text-charcoal/50">
            <Link to="/forgot-admin-password" className="text-gold hover:underline">
              Forgot admin password?
            </Link>
            <Link to="/contact" className="text-gold hover:underline">
              Contact support
            </Link>
          </div>
        </Card>
      </section>
    </PublicLayout>
  );
}
