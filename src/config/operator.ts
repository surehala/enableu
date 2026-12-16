// Who runs the service during the pilot. Kept in config because the operator
// may change (for example to a trust or company) once there is traction.
// Fill these in only when confirmed; pages show "to be confirmed" until then.
export const operator = {
  legalName: null as string | null,        // e.g. the individual or entity registered for SMS (DLT)
  city: "Bengaluru, Karnataka, India",
  contactEmail: "info@uenable.org" as string | null,
  // A founder's personal number for the pilot: never show a person's name with it.
  contactPhone: "+91 98451 93632" as string | null,
  whatsapp: "919845193632" as string | null,
  grievanceOfficer: "info@uenable.org" as string | null, // a named officer may be needed; lawyer to confirm
  termsVersion: "2026-12-draft-3",         // must match app_settings.policy_version
  termsUpdated: "2026-12-15",
};
