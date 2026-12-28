// GitHub Actions and other CI hosts set detection vars. CLI snapshot --out
// and update refuse to write in that environment. Unit tests that capture a
// baseline must run as a local write. Tests that assert the refusal still
// set these vars themselves after this setup file runs.
const CI_ENV_VARS = ["CI", "GITHUB_ACTIONS", "TF_BUILD", "JENKINS_URL", "BUILDKITE", "GITLAB_CI", "CIRCLECI"] as const;

for (const name of CI_ENV_VARS) {
  delete process.env[name];
}

// refuseCiWrite looks up CI vars case-insensitively, so drop any matching key.
for (const key of Object.keys(process.env)) {
  if (CI_ENV_VARS.some((name) => key.toLowerCase() === name.toLowerCase())) {
    delete process.env[key];
  }
}
