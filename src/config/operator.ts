// Who runs the service during the pilot. Kept in config because the operator
// may change (for example to a trust or company) once there is traction.
// Fill these in only when confirmed; pages show "to be confirmed" until then.
export const operator = {
  legalName: null as string | null,        // e.g. the individual or entity registered for SMS (DLT)
  city: "Bengaluru, Karnataka, India",
  contactEmail: null as string | null,     // separate EnableU email, planned
  contactPhone: null as string | null,     // separate EnableU SIM, planned
  grievanceOfficer: null as string | null, // name or role for privacy complaints
  termsVersion: "2026-12-draft",           // must match app_settings.policy_version
  termsUpdated: "2026-12-08",
};
