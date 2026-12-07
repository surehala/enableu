# Translations

Agreed approach: automated drafts and checks for all text; a native speaker reviews safety, legal and consent wording before public launch.

- Text lives in `src/i18n/messages/{en,kn,hi}.json` with stable keys. Equipment categories and localities carry their own Kannada and Hindi names in the database.
- `_meta.status` is `machine_draft`, `needs_review` or `reviewed`.
- `src/i18n/review-required.json` lists keys that must be reviewed by a person (safety, consent, money, legal meaning).
- `pnpm i18n:check` fails on missing keys, empty strings or broken `{placeholders}`, and warns on long strings and unreviewed safety keys. It runs in CI.
- Planned (M4): a back-translation report that turns Kannada and Hindi back into English for a quick meaning check.
