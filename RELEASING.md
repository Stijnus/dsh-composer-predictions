# Releasing

> **Shared release pipeline (current).** `.github/workflows/release.yml` is a
> thin caller of the reusable workflow in
> [`Stijnus/dsh-plugin-workflows`](https://github.com/Stijnus/dsh-plugin-workflows).
> A `v*` tag validates the tag, installs, typechecks/builds/tests, publishes to
> npm with provenance, creates the GitHub Release with the exact npm tarball and
> SHA-256, records the publish time in `market-index.json` (this repository and
> the suite index) and purges jsDelivr. **The market-index update is automatic**
> — no manual edit or commit is needed after npm confirms the version.
> `workflow_dispatch` is a dry run; set `sync_index=true` to refresh the indexes
> for an already published version. Trusted-publishing setup and the release
> steps below remain valid unless they mention a separate `github-release.yml`
> or a manual market-index update.

Releases start by pushing a tag. The shared pipeline tests the commit,
publishes it to npm with a provenance attestation, creates the GitHub Release,
and records the version in the suite market index after npm confirms it. The
remaining manual steps are listed under "Finish publication" below.

Trusted publishing was configured and validated on 2026-10-25 by the successful
GitHub Actions publication of 1.2.1 with npm provenance. Future new version tags
use this connection; no npm token is stored in GitHub.

## One-time setup: trusted publishing

The workflow authenticates with OIDC, so no `NPM_TOKEN` secret is needed — but
npm must be told which repository and workflow may publish.

1. Open <https://www.npmjs.com/package/dsh-composer-predictions> → **Settings**.
2. Under **Trusted publishing**, add a **GitHub Actions** publisher:
   - Organization or user: `Stijnus`
   - Repository: `dsh-composer-predictions`
   - Workflow filename: `release.yml`
   - Environment: leave empty
   - Allowed actions: enable direct `npm publish`
3. Save. Complete the first successful publication within two days, before a
   new publisher configuration expires.

Until this exists, a tag for an unpublished version fails at the publish step
with an authentication error. The existing bypass-2FA publishing token cannot
manage trusted publishers (`npm trust` returns 403); use an interactive npm
login with account 2FA for this one-time setup. Do not copy the token into GitHub.

## Cut a release

```bash
# 1. Version and changelog
npm version patch --no-git-tag-version   # or minor / major
#   move the [Unreleased] entries in CHANGELOG.md under the new version

# 2. Ship it
release_version="$(node -p "require('./package.json').version")"
git add -A
git commit -m "${release_version}: <summary>"
git tag -a "v${release_version}" -m "${release_version}"
git push origin main
git push origin "v${release_version}"
```

The tag push starts the workflow: it checks that the tag matches
`package.json`, runs `npm test`, then publishes with provenance.

## Market index

`market-index.json` is the suite's DSH format-1 index: a Discover tab can
subscribe to it, and it lists this package plus the sibling plugins, one pinned
version per entry. The shared release workflow records this package's entry
(version, exact npm `publishTimestamp` in Unix seconds, `source` and
`engines.dsh`) after npm confirms the version, and purges the jsDelivr copy.
Do not edit it by hand; if the index step fails after a successful publish, run
the release workflow manually with `sync_index=true`.

The entry always names a version npm actually serves. Discover compares it with
the installed copy to decide between **Installed**, **Update**, and not
installed. For a sibling plugin's manual recovery, bump only that package's
entry and commit as `market: record the <version> publish time`.

Index URL: https://raw.githubusercontent.com/Stijnus/dsh-composer-predictions/main/market-index.json

## Verify

```bash
npm view dsh-composer-predictions version
npm view "dsh-composer-predictions@${release_version}" dist.attestations
```

The npm package page also shows a **Provenance** badge linking the published
tarball to the workflow run.

## Finish publication

1. Wait for the tag's release workflow and npm version verification to succeed.
2. The shared workflow creates the GitHub Release, downloads and verifies the
   exact public npm tarball, attaches it with a `.sha256` file, and records the
   checksum in the notes. Describe metadata-only releases as such; do not imply
   they fix search ranking.
3. The shared workflow updates the market index from npm metadata and purges the
   public raw URL; no manual index commit is needed.
4. Keep README installation commands unversioned and release links pointed at
   `releases/latest`, so they follow the current release without another npm patch.
5. Update the existing official Discussion and pending directory submission's
   install references. Preserve historical test-version notes and review status.
6. Check npm `latest`, the GitHub release asset, the raw Discover index and main CI.
   External catalog refreshes are not guaranteed to occur at a particular time.

Do not remove published versions or issue keyword-only patches as an assumed
search fix. A missing result in the first 250 name-search matches is not proof
of global index absence. Record filtered-search results and contact npm Support
with those observations if needed. `0.0.0-stage` remains deprecated.

## Notes

- npm publishes asynchronously: a `202` from the registry can take minutes to
  appear in `npm view`, so a slow `latest` bump is not a failure. Do not retry
  while the previous publish is still processing.
- Fallback without trusted publishing: add an `NPM_TOKEN` repository secret with
  publish rights and give `actions/setup-node` a `registry-url`, then set
  `NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}` on the publish step. Prefer OIDC.
- `0.0.0-stage` is npm's stub from staged publishing, deprecated in favour of
  current versions; it is not a release.

## Desktop and web upgrade checks

The compatibility range starts at the tested Harness `0.4.0-rc.1` and excludes
`0.3.x`; users on 0.3 stay on 1.3.5. Re-test before widening it. The client uses
`conversation.input.overlay`, `settings.section`, the public input actions, and
resident composer DOM (`[data-composer-card]`, contenteditable, caret geometry).
Host auth uses the required `connection:authentication` sub-service key and
`connection.admit()`, and only accepts owner peers. A Harness upgrade can change
these contracts even within a preview series.

Before tagging, run the tests and install the exact packed tarball in an empty
profile. In both the desktop app and authenticated web GUI, check next-message
and inline suggestions, Tab without sending, Alt+Up/Down, Escape, draft/session
changes, the prediction switch, and persistence of model and delay preferences.
Verify the prediction, settings and model-list routes return 401 for
unauthenticated peers and 403 for cross-site requests, with no model calls.
Keep test drafts unsent and restore existing drafts and preferences afterwards.
