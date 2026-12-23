# Backup test plugin ZIPs

This folder stores immutable, installable WordPress plugin ZIPs from previously accepted milestones for rollback and comparison.

- Keep one ZIP per milestone/source commit.
- Never overwrite or delete a prior backup.
- Each ZIP must contain a single top-level `seatcanvas/` directory and pass `unzip -t`.
- Include a matching metadata `.txt` file with source commit, plugin version and validation evidence.
- Backups are test/recovery builds, not proof of hosted staging or production approval.

See the repository-root `MILESTONE-PLUGIN-ZIP-PROCESS.md` for the mandatory milestone release process.
