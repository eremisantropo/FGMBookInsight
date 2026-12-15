# FGM BookInsight
## Cloudflare
Create a D1 database named fgmbookinsight. Add its actual UUID to wrangler.toml:
```toml
[[d1_databases]]
binding = "DB"
database_name = "fgmbookinsight"
database_id = "ACTUAL_UUID"
```
Run npx wrangler d1 execute fgmbookinsight --remote --file=schema.sql.
Set OPENAI_API_KEY, OPENAI_MODEL and ADMIN_TOKEN via Worker secrets (never commit credentials).
Deploy using npx wrangler deploy or Cloudflare Git integration.
## Pilot
Public reading; new generation and contributions require curator token to prevent uncontrolled costs and spam. No automatic verification, public contributor accounts, Gemini, PWA or moderation UI yet. AI output is unverified. Test with actual configured D1 and API before public release. 
