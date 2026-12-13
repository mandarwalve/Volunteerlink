import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import {
  Sprout,
  UserRound,
  Settings as SettingsIcon,
  LogOut,
  ChevronDown,
  History,
} from "lucide-react";

import { supabase } from "./lib/supabase";
import Settings from "./pages/Settings";
import VolunteerDashboard from "./pages/volunteer/VolunteerDashboard";
import VolunteerHistory from "./pages/volunteer/VolunteerHistory";
import OrganizerSpace from "./pages/organizer/OrganizerSpace";
import "./App.css";

type Role = "volunteer" | "organizer";
type AuthStep =
  | "form"
  | "otp"
  | "organizer-password"
  | "recovery-email"
  | "recovery-otp"
  | "recovery-password";

function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [isLogin, setIsLogin] = useState(true);
  const [role, setRole] = useState<Role>("volunteer");
  const [step, setStep] = useState<AuthStep>("form");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otp, setOtp] = useState("");

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession();

      if (!mounted) return;

      if (error) setMessage("Unable to restore your session.");

      setUser(data.session?.user ?? null);
      setCheckingSession(false);
    }

    loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const emailRegex = /^[A-Za-z0-9._%+-]+@(gmail\.com|yahoo\.com)$/i;
  const nameRegex = /^[\p{L}\p{M} .'-]+$/u;
  const emojiRegex = /[\p{Extended_Pictographic}\uFE0F\u200D]/u;
  const passwordRegex = /^[\x21-\x7E]{8,72}$/;

  function validateName() {
    const cleanName = fullName.trim();

    if (!cleanName || cleanName.length > 60) {
      setMessage("Enter a name between 1 and 60 characters.");
      return false;
    }

    if (emojiRegex.test(cleanName) || !nameRegex.test(cleanName)) {
      setMessage("Use letters, spaces, apostrophes and hyphens only.");
      return false;
    }

    return true;
  }

  async function handleSendOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    const cleanEmail = email.trim().toLowerCase();

    if (!emailRegex.test(cleanEmail)) {
      setMessage("Please enter a valid Gmail or Yahoo email address.");
      return;
    }

    if (!isLogin && !validateName()) return;

    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: cleanEmail,
        options: {
          shouldCreateUser: !isLogin,
          ...(isLogin
            ? {}
            : {
                data: {
                  full_name: fullName.trim(),
                  role,
                },
              }),
        },
      });

      if (error) throw error;

      setOtp("");
      setPassword("");
      setConfirmPassword("");
      setStep("otp");
      setMessage("Verification code sent. Check your email.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to send OTP.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleOrganizerLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!passwordRegex.test(password)) {
      setMessage("Password must be 8–72 characters without spaces.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (error) throw error;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to sign in.");
    } finally {
      setLoading(false);
    }
  }

  // Send password recovery OTP
  async function handleForgotPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    const cleanEmail = email.trim().toLowerCase();

    if (!emailRegex.test(cleanEmail)) {
      setMessage("Please enter a valid Gmail or Yahoo email address.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail);

      if (error) throw error;

      setOtp("");
      setStep("recovery-otp");
      setMessage("Password reset code sent. Check your email.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to send reset code.",
      );
    } finally {
      setLoading(false);
    }
  }

  // Verify recovery OTP
  async function handleVerifyRecoveryOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!/^\d{8}$/.test(otp.trim())) {
      setMessage("Enter the 8-digit verification code.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp.trim(),
        type: "recovery",
      });

      if (error) throw error;

      setPassword("");
      setConfirmPassword("");
      setStep("recovery-password");
      setMessage("Email verified. Create your new password.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Invalid recovery code.",
      );
    } finally {
      setLoading(false);
    }
  }

  // Save new password
  async function handleResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!passwordRegex.test(password)) {
      setMessage("Password must be 8–72 characters without spaces.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) throw error;

      await supabase.auth.signOut();

      setPassword("");
      setConfirmPassword("");
      setOtp("");
      setIsLogin(true);
      setRole("organizer");
      setStep("form");
      setMessage("Password updated successfully. Please sign in.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to update password.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!/^\d{8}$/.test(otp.trim())) {
      setMessage("Enter the 8-digit verification code.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp.trim(),
        type: "email",
      });

      if (error) throw error;

      if (role === "organizer" && !isLogin) {
        setStep("organizer-password");
        setMessage("Email verified! Now create your organizer password.");
      } else {
        setMessage("Email verified successfully.");
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "OTP verification failed.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSetOrganizerPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (!passwordRegex.test(password)) {
      setMessage("Password must be 8–72 characters without spaces.");
      return;
    }

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password,
      });

      if (error) throw error;

      setMessage("Organizer account created successfully.");
      setIsLogin(true);
      setStep("form");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to set password.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    setLoading(true);
    const { error } = await supabase.auth.signOut();

    if (error) setMessage(error.message);

    setLoading(false);
  }

  if (checkingSession) {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <h2>Loading VolunteerLink...</h2>
        </div>
      </main>
    );
  }

  if (
    !user ||
    (role === "organizer" && !isLogin) ||
    step === "recovery-email" ||
    step === "recovery-otp" ||
    step === "recovery-password"
  ) {
    return (
      <Routes>
        <Route
          path="*"
          element={
            <main className="auth-page">
              <section className="welcome-panel">
                <div className="brand">
                  <span className="brand-icon">V</span>
                  <span>VolunteerLink</span>
                </div>

                <div className="welcome-content">
                  <span className="eyebrow">MAKE AN IMPACT</span>
                  <h1>
                    Small acts.
                    <br />
                    Big changes.
                  </h1>
                  <p>
                    Find meaningful volunteering opportunities, connect with
                    your community, and make every hour count.
                  </p>
                  <div className="welcome-footer">
                    <Sprout size={20} />
                    <span>Connect. Volunteer. Make a difference.</span>
                  </div>
                </div>
              </section>

              <section className="form-panel">
                <div className="auth-card">
                  <div className="mobile-brand">
                    <span className="brand-icon">V</span>
                    VolunteerLink
                  </div>

                  <div className="form-heading">
                    <h2>
                      {step === "otp"
                        ? "Verify your email"
                        : step === "recovery-otp"
                          ? "Verify reset code"
                          : step === "organizer-password"
                            ? "Create your password"
                            : step === "recovery-email"
                              ? "Reset your password"
                              : step === "recovery-password"
                                ? "Set a new password"
                                : isLogin
                                  ? "Welcome back!"
                                  : "Join our community"}
                    </h2>
                    <p>
                      {step === "otp" || step === "recovery-otp"
                        ? `Enter the code sent to ${email}.`
                        : step === "organizer-password"
                          ? "Choose a secure password for your organizer account."
                          : step === "recovery-email"
                            ? "Enter your organizer email to receive a recovery code."
                            : step === "recovery-password"
                              ? "Choose a new password for your organizer account."
                              : "Connect with your community and make a difference."}
                    </p>
                  </div>

                  {step === "form" && (
                    <>
                      <div className="auth-tabs">
                        <button
                          type="button"
                          className={isLogin ? "active" : ""}
                          onClick={() => {
                            setIsLogin(true);
                            setMessage("");
                          }}
                        >
                          Login
                        </button>
                        <button
                          type="button"
                          className={!isLogin ? "active" : ""}
                          onClick={() => {
                            setIsLogin(false);
                            setMessage("");
                          }}
                        >
                          Sign up
                        </button>
                      </div>

                      <form
                        onSubmit={
                          isLogin && role === "organizer"
                            ? handleOrganizerLogin
                            : handleSendOtp
                        }
                        className="auth-form"
                      >
                        {!isLogin && (
                          <label>
                            Full name
                            <input
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder="Enter your full name"
                              maxLength={60}
                              required
                            />
                          </label>
                        )}

                        <label>
                          Email address
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@gmail.com"
                            required
                          />
                        </label>

                        <label>
                          Account type
                          <select
                            value={role}
                            onChange={(e) => {
                              setRole(e.target.value as Role);
                              setMessage("");
                            }}
                          >
                            <option value="volunteer">Volunteer</option>
                            <option value="organizer">Organizer</option>
                          </select>
                        </label>

                        {isLogin && role === "organizer" && (
                          <>
                            <label>
                              Password
                              <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                              />
                            </label>

                            <button
                              type="button"
                              className="settings-cancel-button"
                              onClick={() => {
                                setStep("recovery-email");
                                setMessage("");
                              }}
                            >
                              Forgot password?
                            </button>
                          </>
                        )}

                        <button
                          className="submit-button"
                          type="submit"
                          disabled={loading}
                        >
                          {loading
                            ? "Please wait..."
                            : isLogin
                              ? role === "volunteer"
                                ? "Send login code"
                                : "Sign in"
                              : "Continue"}
                        </button>
                      </form>
                    </>
                  )}

                  {step === "otp" && (
                    <form onSubmit={handleVerifyOtp} className="auth-form">
                      <label>
                        8-digit verification code
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={8}
                          value={otp}
                          onChange={(e) =>
                            setOtp(
                              e.target.value.replace(/\D/g, "").slice(0, 8),
                            )
                          }
                          placeholder="Enter 8-digit OTP"
                          required
                        />
                      </label>

                      <button
                        className="submit-button"
                        type="submit"
                        disabled={loading || otp.length !== 8}
                      >
                        {loading ? "Verifying..." : "Verify email"}
                      </button>

                      <button
                        type="button"
                        className="settings-cancel-button"
                        onClick={() => {
                          setStep("form");
                          setOtp("");
                          setMessage("");
                        }}
                      >
                        Back
                      </button>
                    </form>
                  )}

                  {step === "organizer-password" && (
                    <form
                      onSubmit={handleSetOrganizerPassword}
                      className="auth-form"
                    >
                      <label>
                        New password
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          minLength={8}
                          maxLength={72}
                          required
                        />
                      </label>

                      <label>
                        Confirm password
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          minLength={8}
                          maxLength={72}
                          required
                        />
                      </label>

                      <button
                        className="submit-button"
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? "Saving..." : "Create password"}
                      </button>
                    </form>
                  )}

                  {step === "recovery-email" && (
                    <form onSubmit={handleForgotPassword} className="auth-form">
                      <label>
                        Email address
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@gmail.com"
                          required
                        />
                      </label>

                      <button
                        className="submit-button"
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? "Sending..." : "Send reset code"}
                      </button>

                      <button
                        type="button"
                        className="settings-cancel-button"
                        onClick={() => {
                          setStep("form");
                          setMessage("");
                        }}
                      >
                        Back
                      </button>
                    </form>
                  )}

                  {step === "recovery-otp" && (
                    <form
                      onSubmit={handleVerifyRecoveryOtp}
                      className="auth-form"
                    >
                      <label>
                        8-digit verification code
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={8}
                          value={otp}
                          onChange={(e) =>
                            setOtp(
                              e.target.value.replace(/\D/g, "").slice(0, 8),
                            )
                          }
                          placeholder="Enter 8-digit OTP"
                          required
                        />
                      </label>

                      <button
                        className="submit-button"
                        type="submit"
                        disabled={loading || otp.length !== 8}
                      >
                        {loading ? "Verifying..." : "Verify code"}
                      </button>

                      <button
                        type="button"
                        className="settings-cancel-button"
                        onClick={() => {
                          setStep("recovery-email");
                          setOtp("");
                          setMessage("");
                        }}
                      >
                        Back
                      </button>
                    </form>
                  )}

                  {step === "recovery-password" && (
                    <form onSubmit={handleResetPassword} className="auth-form">
                      <label>
                        New password
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          minLength={8}
                          maxLength={72}
                          required
                        />
                      </label>

                      <label>
                        Confirm password
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          minLength={8}
                          maxLength={72}
                          required
                        />
                      </label>

                      <button
                        className="submit-button"
                        type="submit"
                        disabled={loading}
                      >
                        {loading ? "Updating..." : "Update password"}
                      </button>
                    </form>
                  )}

                  {message && (
                    <p className="auth-message" role="status">
                      {message}
                    </p>
                  )}

                  <p className="form-bottom">
                    VolunteerLink — Connect. Volunteer. Make a difference.
                  </p>
                </div>
              </section>
            </main>
          }
        />
      </Routes>
    );
  }

  return (
    <AuthenticatedApp user={user} onLogout={handleLogout} loading={loading} />
  );
}

function AuthenticatedApp({
  user,
  onLogout,
  loading,
}: {
  user: User;
  onLogout: () => void;
  loading: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [role, setRole] = useState<Role | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);

  const displayName =
    user.user_metadata?.full_name || user.email?.split("@")[0] || "Volunteer";

  useEffect(() => {
    let active = true;

    async function loadRole() {
      const { data, error } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (!active) return;

      if (error) {
        console.error("Unable to load profile role:", error.message);
      } else if (data?.role === "organizer" || data?.role === "volunteer") {
        setRole(data.role);
      }

      setProfileLoading(false);
    }

    loadRole();

    return () => {
      active = false;
    };
  }, [user.id]);

  if (profileLoading) {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <h2>Loading your dashboard...</h2>
        </div>
      </main>
    );
  }

  if (!role) {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <h2>Profile not found</h2>
          <p>Your account role could not be loaded.</p>
          <button className="submit-button" onClick={onLogout}>
            Sign out
          </button>
        </div>
      </main>
    );
  }

  return (
    <>
      <header className="dashboard-header">
        <Link to="/" className="brand">
          <span className="brand-icon">
            <Sprout size={22} />
          </span>
          <span>VolunteerLink</span>
        </Link>

        <div className="header-actions">
          <div className="profile-menu-wrapper">
            <button
              className="profile-menu-button"
              onClick={() => setMenuOpen(!menuOpen)}
              aria-expanded={menuOpen}
              type="button"
            >
              <UserRound size={19} />
              <span>{displayName}</span>
              <ChevronDown size={16} />
            </button>

            {menuOpen && (
              <div className="profile-dropdown">
                {role === "volunteer" && (
                  <Link to="/history" onClick={() => setMenuOpen(false)}>
                    <History size={17} />
                    My History
                  </Link>
                )}

                <Link to="/settings" onClick={() => setMenuOpen(false)}>
                  <SettingsIcon size={17} />
                  Settings
                </Link>

                <button type="button" onClick={onLogout} disabled={loading}>
                  <LogOut size={17} />
                  {loading ? "Please wait..." : "Logout"}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <Routes>
        <Route
          path="/"
          element={
            role === "volunteer" ? (
              <VolunteerDashboard />
            ) : (
              <OrganizerSpace
                userId={user.id}
                defaultEmail={user.email}
                displayName={displayName}
              />
            )
          }
        />

        <Route
          path="/history"
          element={
            role === "volunteer" ? (
              <VolunteerHistory />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />

        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default App;
