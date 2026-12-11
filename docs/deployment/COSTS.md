# Running costs (estimate)

**Date of the figures: 11 December 2026.** They are taken from
[`docs/research/PROVIDER_RESEARCH_2026-12.md`](../research/PROVIDER_RESEARCH_2026-12.md), which used
web-search excerpts of the vendors' pricing pages. Those pages were not opened directly, so treat
every price as a **VENDOR CLAIM** and confirm it in writing before you pay. All amounts are USD per
month, excluding tax.

Not included: the domain name, payment transaction fees, overage charges, local tax, and staff time.

## Monthly estimate

| Item | Minimal launch | Recommended | Growth |
| --- | --- | --- | --- |
| Hosting | Vercel Pro, 1 seat: $20 | Vercel Pro: $20 | Vercel Pro, 2 seats: $40 |
| Database | Supabase Pro: $25 | Supabase Pro $25 + custom domain $10 | + PITR $100 + larger compute (UNKNOWN) |
| Email | Resend Free: $0 (3,000/month, **100/day cap**) | Resend Pro: $20 (50,000/month, no daily cap) | Resend Pro: $20 |
| Monitoring | $0 (UptimeRobot Free, built-in error log) | $0 | Sentry Team $29 + uptime about $12 |
| Apple sign-in (only if wanted) | $0 | $8.25 ($99/year) | $8.25 |
| **Total** | **about $45** | **about $83** | **about $244, plus compute** |

## Notes

- **Vercel Hobby ($0) is not an option.** Its terms allow only personal, non-commercial use
  ([Vercel terms](https://vercel.com/legal/terms)). Pro includes $20 of usage credit
  ([Pro plan](https://vercel.com/docs/plans/pro-plan)).
- **Supabase Free ($0) is not an option for production.** It pauses when idle and has no automatic
  backups ([pausing](https://supabase.com/kb/faqs/platform/free-project-pausing),
  [pricing](https://supabase.com/pricing)). A Free project is fine for **staging**, which holds no real
  customer data.
- **Resend Free** caps sending at 100 emails a day. Above that, order and booking confirmations could be
  silently dropped. The research recommends Pro before real traffic ([Resend pricing](https://resend.com/pricing)).
- **PITR** (about $100/month) is recommended before online payments or paid memberships go live
  ([SUPABASE_PRODUCTION_CHECKLIST.md](SUPABASE_PRODUCTION_CHECKLIST.md) §4).
- **Sentry** Developer is free (5,000 errors/month, 1 user); Team is $26–29/month ([Sentry pricing](https://sentry.io/pricing/)).
  UptimeRobot Free gives 50 monitors at 5 minutes ([UptimeRobot pricing](https://uptimerobot.com/pricing)).
  Its commercial-use terms are UNKNOWN.

## Costs not in the research table (UNKNOWN: to price before launch)

| Item | Why it may cost money |
| --- | --- |
| GitHub Actions minutes | The repository is private. Each CI run uses runner minutes beyond the free monthly allowance ([Actions billing](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions)). Estimate: 15–25 minutes per run (not measured on GitHub) |
| Second Supabase project for staging | Free if it stays on the Free plan; a Pro staging project would add compute cost |
| Off-platform backup storage | Encrypted daily `pg_dump` copies plus storage files ([../DATABASE_BACKUP_RESTORE.md](../DATABASE_BACKUP_RESTORE.md)) |
| Vercel usage beyond the included credit | Bandwidth, function time and image optimisation at real traffic levels |
| Online payment provider | Sentoo: 1%, capped at $1.50, plus 0.75% for e-commerce (VENDOR CLAIM, dated pages). Card acquiring fees are not published |
| Exchange rate | Billed in USD. The XCG equivalent depends on the bank's rate. The 1.79 peg is UNKNOWN on a current central-bank page |

Review these figures against real invoices every month ([MONITORING.md](MONITORING.md) §7).
