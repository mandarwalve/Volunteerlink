import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  UserRound,
  Lock,
  Languages,
  Pencil,
  Save,
  X,
  LoaderCircle,
} from "lucide-react";
import "../App.css";

type Language = "en" | "hi" | "mr";

function Settings() {
  const [language, setLanguage] = useState<Language>("en");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success",
  );

  useEffect(() => {
    async function loadProfile() {
      const { data, error } = await supabase.auth.getUser();

      if (error || !data.user) {
        setMessage("Unable to load your profile.");
        setMessageType("error");
        setLoading(false);
        return;
      }

      setFullName(data.user.user_metadata?.full_name || "");
      setEmail(data.user.email || "");
      setLoading(false);
    }

    loadProfile();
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
        <p>Manage your profile and application preferences.</p>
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
                  setFullName(fullName);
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

      <section className="settings-card">
        <div className="settings-card-title">
          <Lock size={23} />
          <div>
            <h2>Change Password</h2>
            <p>Keep your account secure.</p>
          </div>
        </div>
        <p>Password changing will be added here.</p>
      </section>

      <section className="settings-card">
        <div className="settings-card-title">
          <Languages size={23} />
          <div>
            <h2>Language</h2>
            <p>Choose your preferred application language.</p>
          </div>
        </div>

        <select
          value={language}
          onChange={(event) => setLanguage(event.target.value as Language)}
        >
          <option value="en">English</option>
          <option value="hi">Hindi</option>
          <option value="mr">Marathi</option>
        </select>
      </section>

      {message && (
        <p className={`settings-message ${messageType}`} role="status">
          {message}
        </p>
      )}
    </main>
  );
}

export default Settings;
