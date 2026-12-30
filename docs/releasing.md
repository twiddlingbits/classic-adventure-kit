# Release the kit

Use the [manual workflow](../.github/workflows/npm-publish.yml) on `main` for approved npm releases. A push alone never publishes. The repository and npm share the root README.

1. Review the changes since the previous version, including save compatibility, package contents and the installation instructions. Set the same version in the manifest and lockfile. Run `npm ci --ignore-scripts`, `npm test`, `npm run test:package` and `npm run test:browser`. Check the planned tag is unused.
2. Push the tested commit. Run **prepare**. Record the full commit and SHA-256. Inspect the archive from the run. The package test installs this exact file. No games from `games/`, private logs or credentials belong in it.
3. Use **publish** with that digest on the same commit. Configure [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) for this repository and `npm-publish.yml` before the first direct release. Keep two-factor authentication on. If a job is interrupted, check the registry before retrying.
4. Run **verify** with the same digest to check the public archive, latest version, README and examples. If the registry is still updating, retry verification alone.
5. Create a GitHub Release with `gh release create vX.Y.Z --target <tested-commit> --title "Classic Adventure Kit X.Y.Z" --notes-file <notes>`. Include the npm link, changes, compatibility, tested commit and archive SHA-256. Confirm the tag points to that commit. Never move an existing release tag.
6. Check downstream hosts with the public npm version. Keep the reviewed game sources independent of the engine dependency. A package release does not deploy a website.

## First publication only

For 0.1.0, use **stage-first** in step 3 with the reviewed digest and a temporary stage-only Actions secret. [Staging](https://docs.npmjs.com/staged-publishing/) reserves the new name publicly. Review the version and approve it on npm with two-factor authentication. Revoke the temporary token and delete the secret after staging. Use trusted publishing for subsequent versions.
