// GitHub Actions sets CI=true. CLI snapshot --out and update refuse to write
// in that environment. Unit tests that capture a baseline must run as a local
// write, then restore the refusal checks that set CI themselves.
delete process.env.CI;
