import { useState } from "react";
import type { FormEvent } from "react";
import { Building2, FileText, Mail, ArrowRight, Sprout } from "lucide-react";
import { supabase } from "../../lib/supabase";

export type Organization = {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  contact_email: string;
};

type OrganizationSetupProps = {
  userId: string;
  defaultEmail?: string;
  onCreated: (organization: Organization) => void;
};

const contactEmailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function OrganizationSetup({
  userId,
  defaultEmail = "",
  onCreated,
}: OrganizationSetupProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [contactEmail, setContactEmail] = useState(defaultEmail);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage("");

    const cleanName = name.trim();
    const cleanDescription = description.trim();
    const cleanEmail = contactEmail.trim().toLowerCase();

    if (!cleanName || cleanName.length > 100) {
      setErrorMessage("Enter an organization name (1–100 characters).");
      return;
    }

    if (!cleanDescription || cleanDescription.length > 1000) {
      setErrorMessage("Enter a description (1–1000 characters).");
      return;
    }

    if (!contactEmailRegex.test(cleanEmail)) {
      setErrorMessage("Enter a valid contact email address.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase
        .from("organizations")
        .insert({
          owner_id: userId,
          name: cleanName,
          description: cleanDescription,
          contact_email: cleanEmail,
        })
        .select("id, owner_id, name, description, contact_email")
        .single();

      if (error) throw error;

      onCreated(data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to create organization.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="org-setup-page">
      <section className="org-setup-card">
        <div className="org-setup-header">
          <div className="org-setup-badge">
            <Sprout size={20} />
          </div>
          <span className="eyebrow">ORGANIZATION SETUP</span>
          <h1>Set up your organization</h1>
          <p>
            Tell volunteers who you are before publishing opportunities and
            managing events.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="org-setup-form">
          <label className="org-setup-field">
            <span className="org-setup-label">
              <Building2 size={16} />
              Organization name
            </span>
            <input
              type="text"
              placeholder="e.g. Green Earth Collective"
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </label>

          <label className="org-setup-field">
            <span className="org-setup-label">
              <FileText size={16} />
              Description
            </span>
            <textarea
              placeholder="Describe your mission, community focus, and how volunteers help..."
              value={description}
              maxLength={1000}
              rows={4}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </label>

          <label className="org-setup-field">
            <span className="org-setup-label">
              <Mail size={16} />
              Contact email
            </span>
            <input
              type="email"
              placeholder="contact@organization.org"
              value={contactEmail}
              maxLength={254}
              onChange={(e) => setContactEmail(e.target.value)}
              required
            />
          </label>

          {errorMessage && (
            <p className="org-setup-error" role="alert">
              {errorMessage}
            </p>
          )}

          <button className="submit-button" type="submit" disabled={loading}>
            <span>
              {loading ? "Creating organization..." : "Create organization"}
            </span>
            {!loading && <ArrowRight size={17} />}
          </button>
        </form>
      </section>
    </main>
  );
}

export default OrganizationSetup;
