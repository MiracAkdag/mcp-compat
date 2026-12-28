## Summary

<!-- What compatibility question does this change answer? -->

## Checklist

- [ ] `npm ci`, `npm run build`, and `npm run check` pass locally
- [ ] Tests cover the change; rebuilt `dist/` is committed when `src/` changed
- [ ] Breaking-change claims include a witness payload certified against both schemas (Ajv oracle)
- [ ] Completeness ledger updated if this adds a JSON Schema keyword or MCP field, plus an Ajv oracle test
- [ ] Docs that quote CLI output match a real `node dist/cli.js` run on the committed files
- [ ] No secrets in `package-lock.json`, snapshots, fixtures, or docs
- [ ] `compare` still never starts a server; `snapshot` / `check` still list tools only
