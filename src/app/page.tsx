"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { createClient } from "@supabase/supabase-js";
import { Eye, EyeOff, Moon, Sun } from "lucide-react";
import { useTheme } from "@/app/providers/ThemeProvider";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
);

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const { darkMode, toggleTheme } = useTheme();
  const router = useRouter();

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [darkMode]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const enteredEmail = email.trim().toLowerCase();

    try {
      const sessionClearResponse = await fetch("/api/auth/logout", { method: "POST" });
      if (!sessionClearResponse.ok) {
        throw new Error("Could not clear the previous secure session. Please try again.");
      }

      const adminResponse = await fetch("/api/auth/admin-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: enteredEmail, password }),
      });
      if (adminResponse.ok) {
        const { user } = await adminResponse.json();
        localStorage.setItem("user_id", "00000000-0000-0000-0000-000000000000");
        localStorage.setItem("user_role", "admin");
        localStorage.setItem("user_name", user.name);
        localStorage.setItem("user_email", user.email);
        localStorage.removeItem("allowed_tabs");

        router.push("/admin/dashboard");
        return;
      }
      if (adminResponse.status !== 401) {
        const result = await adminResponse.json();
        throw new Error(result.error || "Could not sign in as admin.");
      }

      const { data: employee, error: employeeError } = await supabase
        .from("employee_credentials")
        .select("id, auto_pass, role, name")
        .eq("email", enteredEmail)
        .maybeSingle();

      if (employeeError) throw employeeError;

      if (employee) {
        if (employee.auto_pass !== password) {
          throw new Error("Invalid password.");
        }

        localStorage.setItem("user_id", employee.id);
        localStorage.setItem("user_role", employee.role);
        localStorage.setItem("user_name", employee.name);
        localStorage.setItem("user_email", enteredEmail);
        localStorage.removeItem("allowed_tabs");

        router.push(
          employee.role.toLowerCase() === "admin"
            ? "/admin/dashboard"
            : "/employee/dashboard"
        );
        return;
      }

      const { data: subAdmin, error: subAdminError } = await supabase
        .from("sub_admins")
        .select("id, auto_pass, name, department, allowed_tabs")
        .eq("email", enteredEmail)
        .maybeSingle();

      if (subAdminError) throw subAdminError;

      if (subAdmin) {
        if (subAdmin.auto_pass !== password) {
          throw new Error("Invalid password.");
        }

        const allowedTabs: string[] = subAdmin.allowed_tabs || [];
        localStorage.setItem("user_id", subAdmin.id);
        localStorage.setItem("user_role", "sub-admin");
        localStorage.setItem("user_name", subAdmin.name);
        localStorage.setItem("user_email", enteredEmail);
        localStorage.setItem("user_department", subAdmin.department || "");
        localStorage.setItem("allowed_tabs", JSON.stringify(allowedTabs));

        if (allowedTabs.includes("/admin/dashboard")) {
          router.push("/admin/dashboard");
        } else if (allowedTabs.length > 0) {
          router.push(allowedTabs[0]);
        } else {
          throw new Error("This account has no page access assigned. Contact your administrator.");
        }
        return;
      }

      throw new Error("No account found for this email.");
    } catch (err: unknown) {
      console.error("Login failed:", err);
      setError(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className={`relative min-h-screen flex items-center justify-center px-4 py-8 overflow-hidden transition-colors duration-300 ${
        darkMode ? "bg-[#0b0f0a] text-zinc-100" : "bg-[#e9eee0] text-slate-900"
      }`}
    >
      {/* Top brand accent hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#505824] via-[#ffcf0f] to-[#505824]"
      />

      {/* Ambient radial glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 ${
          darkMode
            ? "bg-[radial-gradient(ellipse_at_top_right,_rgba(255,207,15,0.09),_transparent_45%),radial-gradient(ellipse_at_bottom_left,_rgba(163,190,94,0.12),_transparent_50%)]"
            : "bg-[radial-gradient(ellipse_at_top_right,_rgba(255,207,15,0.22),_transparent_45%),radial-gradient(ellipse_at_bottom_left,_rgba(80,88,36,0.15),_transparent_50%)]"
        }`}
      />

      {/* Centered Login Card */}
      <div
        className={`relative z-10 w-full max-w-[420px] overflow-hidden rounded-3xl border transition-all duration-300 ${
          darkMode
            ? "border-[#d4e19c]/15 bg-[#151916] shadow-[0_24px_70px_rgba(0,0,0,0.55)]"
            : "border-[#505824]/15 bg-white shadow-[0_20px_60px_rgba(35,42,20,0.12)]"
        }`}
      >
        {/* Sleek top brand accent strip */}
        <div className="h-[3px] w-full bg-gradient-to-r from-[#505824] via-[#ffcf0f] to-[#505824]" />

        <div className="relative p-7 sm:p-9">
          {/* Theme toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            className={`absolute top-5 right-5 flex h-9 w-9 items-center justify-center rounded-xl border transition-all duration-150 ${
              darkMode
                ? "border-[#d4e19c]/15 bg-white/[0.05] text-[#ffcf0f] hover:bg-white/[0.1]"
                : "border-[#505824]/15 bg-[#f2f5ea] text-[#505824] hover:bg-[#e7ecd9]"
            }`}
            aria-label={`Switch to ${darkMode ? "light" : "dark"} mode`}
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Centered Logo */}
          <div className="flex justify-center mb-5 mt-1">
            <span
              className={`flex h-24 w-24 items-center justify-center rounded-2xl p-3 transition-colors ${
                darkMode
                  ? "bg-[#f8faef] ring-1 ring-[#ffcf0f]/50 shadow-md"
                  : "bg-[#f6f8f1] ring-1 ring-[#505824]/15"
              }`}
            >
              <Image
                src="/logo-full.png"
                alt="Rakvih Logo"
                width={84}
                height={84}
                className="h-auto w-full object-contain"
                priority
              />
            </span>
          </div>

          {/* Title only — clean and minimal */}
          <h1
            className={`text-center text-2xl font-semibold tracking-tight mb-7 ${
              darkMode ? "text-[#d4e19c]" : "text-[#505824]"
            }`}
          >
            CRM Portal
          </h1>

          {/* Form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className={`mb-1.5 block text-xs font-semibold uppercase tracking-wider ${
                  darkMode ? "text-[#d4e19c]/85" : "text-[#505824]/85"
                }`}
              >
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                placeholder="name@rakvih.com"
                disabled={isLoading}
                className={`h-12 w-full rounded-xl border px-4 text-sm outline-none transition-all duration-200 disabled:opacity-60 focus:ring-4 ${
                  darkMode
                    ? "border-white/10 bg-[#0d110b] text-zinc-100 placeholder-zinc-500 focus:border-[#d4e19c] focus:ring-[#d4e19c]/15"
                    : "border-slate-200 bg-[#f6f8f1] text-slate-900 placeholder-slate-400 focus:border-[#505824] focus:bg-white focus:ring-[#505824]/12"
                }`}
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError("");
                }}
                required
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className={`mb-1.5 block text-xs font-semibold uppercase tracking-wider ${
                  darkMode ? "text-[#d4e19c]/85" : "text-[#505824]/85"
                }`}
              >
                Password
              </label>
              <div className="relative w-full">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  disabled={isLoading}
                  className={`h-12 w-full rounded-xl border pl-4 pr-12 text-sm outline-none transition-all duration-200 disabled:opacity-60 focus:ring-4 ${
                    darkMode
                      ? "border-white/10 bg-[#0d110b] text-zinc-100 placeholder-zinc-500 focus:border-[#d4e19c] focus:ring-[#d4e19c]/15"
                      : "border-slate-200 bg-[#f6f8f1] text-slate-900 placeholder-slate-400 focus:border-[#505824] focus:bg-white focus:ring-[#505824]/12"
                  }`}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 transition-colors ${
                    darkMode
                      ? "text-zinc-500 hover:bg-white/5 hover:text-zinc-200"
                      : "text-slate-400 hover:bg-slate-200/60 hover:text-[#505824]"
                  }`}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                className={`flex items-center gap-2.5 rounded-xl border p-3.5 text-xs sm:text-sm font-medium ${
                  darkMode
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                <span className="h-2 w-2 shrink-0 rounded-full bg-rose-500" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="mt-2 flex h-12 w-full items-center justify-center rounded-xl bg-gradient-to-r from-[#ffcf0f] to-[#f0bc00] text-sm font-semibold text-[#181f10] shadow-[0_8px_24px_rgba(255,207,15,0.28)] transition-all duration-200 hover:brightness-105 active:scale-[0.99] disabled:opacity-50"
            >
              {isLoading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
