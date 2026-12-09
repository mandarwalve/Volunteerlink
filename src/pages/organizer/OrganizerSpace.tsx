import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import OrganizationSetup, { type Organization } from "./OrganizationSetup";
import OrganizerDashboard from "./OrganizerDashboard";

type OrganizerSpaceProps = {
  userId: string;
  defaultEmail?: string;
  displayName: string;
};

function OrganizerSpace({
  userId,
  defaultEmail,
  displayName,
}: OrganizerSpaceProps) {
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadOrganization = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");

    const { data, error } = await supabase
      .from("organizations")
      .select("id, owner_id, name, description, contact_email")
      .eq("owner_id", userId)
      .maybeSingle();

    if (error) {
      setErrorMessage(error.message);
    } else {
      setOrganization(data);
    }

    setLoading(false);
  }, [userId]);

  useEffect(() => {
    let active = true;

    async function fetchInitial() {
      const { data, error } = await supabase
        .from("organizations")
        .select("id, owner_id, name, description, contact_email")
        .eq("owner_id", userId)
        .maybeSingle();

      if (!active) return;

      if (error) {
        setErrorMessage(error.message);
      } else {
        setOrganization(data);
      }

      setLoading(false);
    }

    fetchInitial();

    return () => {
      active = false;
    };
  }, [userId]);

  if (loading) {
    return (
      <main className="org-setup-page">
        <div className="org-setup-card">
          <h2>Loading your organization...</h2>
        </div>
      </main>
    );
  }

  if (errorMessage) {
    return (
      <main className="org-setup-page">
        <div className="org-setup-card">
          <h2>Unable to load organization</h2>
          <p className="org-setup-error">{errorMessage}</p>
          <button
            type="button"
            className="submit-button"
            onClick={loadOrganization}
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (!organization) {
    return (
      <OrganizationSetup
        userId={userId}
        defaultEmail={defaultEmail}
        onCreated={setOrganization}
      />
    );
  }

  return (
    <OrganizerDashboard organization={organization} displayName={displayName} />
  );
}

export default OrganizerSpace;
