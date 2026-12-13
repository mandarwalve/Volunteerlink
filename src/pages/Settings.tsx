import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { UserRound, Lock, Pencil, Save, X, LoaderCircle } from "lucide-react";
import "../App.css";

type Role = "volunteer" | "organizer";

async function fetchSettingsProfile() {
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return {
      fullName: "",
      email: "",
      role: null as Role | null,
      errorMessage: "Unable to load your profile.",
    };
  }

  const { data: profileData } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", data.user.id)
    .single();

  const resolvedRole: Role | null =
    profileData?.role === "organizer" || profileData?.role === "volunteer"
      ? profileData.role
      : null;

  return {
    fullName:
      profileData?.full_name || data.user.user_metadata?.full_name || "",
    email: data.user.email || "",
    role: resolvedRole,
    errorMessage: "",
  };
}

function Settings() {
  const [role, setRole] = useState<Role | null>(null);
  const [savedName, setSavedName] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success",
  );

  useEffect(() => {
    let active = true;

    fetchSettingsProfile().then((result) => {
      if (!active) return;

      if (result.errorMessage) {
        setMessage(result.errorMessage);
        setMessageType("error");
      } else {
        setSavedName(result.fullName);
        setFullName(result.fullName);
        setEmail(result.email);
        setRole(result.role);
      }

      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  async function handleSaveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    const cleanName = fullName.trim();

    const nameRegex = /^[\p{L}\p{M} .'-]+$/u;
    const emojiRegex = /[\p{Extended_Pictographic}\uFE0F\u200D]/u;

    if (!cleanName) {
      setMessage("Please enter your full name.");
      setMessageType("error");
      return;
    }

    if (emojiRegex.test(cleanName) || !nameRegex.test(cleanName)) {
      setMessage("Use letters, spaces, apostrophes and hyphens only.");
      setMessageType("error");
      return;
    }

    if (cleanName.length > 60) {
      setMessage("Name cannot exceed 60 characters.");
      setMessageType("error");
      return;
    }

    setSaving(true);

    try {
      const { data, error } = await supabase.auth.updateUser({
        data: { full_name: cleanName },
      });

      if (error) throw error;

      if (!data.user) {
        throw new Error("Unable to update your account.");
      }

      const { error: profileError } = await supabase
        .from("profiles")
        .update({ full_name: cleanName })
        .eq("id", data.user.id);

      if (profileError) {
        throw profileError;
      }

      setSavedName(cleanName);
      setFullName(cleanName);
      setEditing(false);
      setMessage("Your profile has been updated successfully.");
      setMessageType("success");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to update profile.",
      );
      setMessageType("error");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    const passwordRegex = /^[\x21-\x7E]{8,72}$/;

    if (!passwordRegex.test(newPassword)) {
      setMessage("Password must be 8–72 characters without spaces.");
      setMessageType("error");
      return;
    }

    if (newPassword !== confirmPassword) {
      setMessage("Passwords do not match.");
      setMessageType("error");
      return;
    }

    setSavingPassword(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) throw error;

      setNewPassword("");
      setConfirmPassword("");
      setMessage("Password updated successfully.");
      setMessageType("success");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to update password.",
      );
      setMessageType("error");
    } finally {
      setSavingPassword(false);
    }
  }

  if (loading) {
    return (
      <main className="settings-page">
        <p>Loading your profile...</p>
      </main>
    );
  }

  return (
    <main className="settings-page">
      <header className="settings-heading">
        <p className="eyebrow">YOUR PREFERENCES</p>
        <h1>Settings</h1>
        <p>Manage your profile and account preferences.</p>
      </header>

      <section className="settings-card">
        <div className="settings-card-title">
          <UserRound size={23} />
          <div>
            <h2>Profile</h2>
            <p>Manage your personal information.</p>
          </div>
        </div>

        {!editing ? (
          <div className="profile-settings-content">
            <div>
              <strong>{fullName}</strong>
              <p>{email}</p>
            </div>

            <button
              type="button"
              className="settings-action-button"
              onClick={() => {
                setMessage("");
                setEditing(true);
              }}
            >
              <Pencil size={16} />
              Edit Profile
            </button>
          </div>
        ) : (
          <form className="profile-edit-form" onSubmit={handleSaveProfile}>
            <label>
              Full name
              <input
                type="text"
                value={fullName}
                maxLength={60}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </label>

            <label>
              Email address
              <input type="email" value={email} disabled />
            </label>

            <div className="settings-form-actions">
              <button
                type="submit"
                className="settings-action-button"
                disabled={saving}
              >
                {saving ? <LoaderCircle size={16} /> : <Save size={16} />}
                {saving ? "Saving..." : "Save Changes"}
              </button>

              <button
                type="button"
                className="settings-cancel-button"
                onClick={() => {
                  setFullName(savedName);
                  setEditing(false);
                  setMessage("");
                }}
                disabled={saving}
              >
                <X size={16} />
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      {role === "organizer" && (
        <section className="settings-card">
          <div className="settings-card-title">
            <Lock size={23} />
            <div>
              <h2>Change Password</h2>
              <p>Keep your organizer account secure.</p>
            </div>
          </div>

          <form className="profile-edit-form" onSubmit={handleChangePassword}>
            <label>
              New password
              <input
                type="password"
                value={newPassword}
                minLength={8}
                maxLength={72}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </label>

            <label>
              Confirm new password
              <input
                type="password"
                value={confirmPassword}
                minLength={8}
                maxLength={72}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </label>

            <div className="settings-form-actions">
              <button
                type="submit"
                className="settings-action-button"
                disabled={savingPassword}
              >
                {savingPassword ? (
                  <LoaderCircle size={16} />
                ) : (
                  <Save size={16} />
                )}
                {savingPassword ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </section>
      )}

      {message && (
        <p className={`settings-message ${messageType}`} role="status">
          {message}
        </p>
      )}
    </main>
  );
}

export default Settings;
