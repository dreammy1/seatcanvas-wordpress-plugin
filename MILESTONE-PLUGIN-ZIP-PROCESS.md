# Milestone plugin ZIP release process

This repository maintains two installable-plugin ZIP locations:

- `latest-current-plugin-zip/` — the newest installable ZIP built from the active milestone branch.
- `backup-test-plugin-zip/` — retained milestone test builds, never silently overwritten.

## Required process after every completed development milestone

1. Finish the milestone implementation on its feature branch. Do not package unfinished work as a completed milestone.
2. Run and pass all relevant automated checks: PHP lint, JavaScript syntax, unit/regression tests, WordPress browser acceptance, and any applicable browser matrix.
3. Confirm the plugin package contains the real plugin bootstrap, required PHP includes, editor and buyer assets, and vendor dependencies. Reject placeholder or empty files.
4. Build a WordPress-installable ZIP with one top-level `seatcanvas/` plugin folder. Validate it using `unzip -t`; verify the expected bootstrap and assets are present.
5. Copy the previous accepted installable ZIP into `backup-test-plugin-zip/` with a milestone/commit-specific filename. Never overwrite or delete earlier backup builds.
6. Build the new milestone ZIP and publish it to `latest-current-plugin-zip/seatcanvas-latest-installable.zip`. Keep a build metadata text file alongside it containing the milestone, source commit, plugin version, build date, and validation run links.
7. Attach the ZIP as a GitHub Actions artifact and commit the ZIP and metadata to the feature branch so it is available from the repository.
8. Update the milestone report and this folder's README if the packaging process changes. Include direct links to the ZIP and validation evidence in the milestone PR.
9. Report what was built, the exact source commit, test outcomes, and any remaining manual QA limitations. Never describe CI as real-device or hosted-staging acceptance.
10. Keep PRs reviewable and unmerged until the user explicitly approves merging. Never deploy to production without explicit approval.

## Automation

The workflow `.github/workflows/milestone-plugin-zip.yml` builds the current milestone package and a retained baseline backup, verifies both, uploads the current ZIP as an Actions artifact, and commits the ZIPs into their respective folders. It is triggered by feature-branch pushes; its own generated ZIP commit is excluded to prevent a workflow loop.

## Naming

- Current: `seatcanvas-latest-installable.zip`
- Backup: `seatcanvas-<milestone>-<source-short-sha>-backup.zip`

Do not put source archives, test reports, or nested Actions artifact ZIPs in these folders. Only WordPress-installable plugin ZIPs belong here.
