# RupeeApex HRMS

Standalone HRMS application for the RupeeApex organization.

## Local development

Install dependencies, configure `DATABASE_URL`, `NEXTAUTH_URL`, and a strong
`NEXTAUTH_SECRET`, then generate the Prisma client and start Next.js:

```bash
npm ci
npx prisma generate
npm run dev
```

The first application launch presents the Primary Super Admin setup form. It
creates the account directly after server-side validation; no SMTP provider,
email verification, OTP, or invitation is required. After signing in, use
**Settings → Super Admin Management → Create Secondary Super Admin** to create
the second account with its password. Only the Primary Super Admin can perform
that operation.

## Primary Super Admin recovery

Recovery is an operator-only CLI procedure. It updates the password and
reactivates only the existing Primary Super Admin identified by the initialized
company record; it cannot create, replace, or transfer an account. It checks the
two-active-account limit and writes an audit event in the same transaction.

Run it only from a trusted host with the intended production database selected.
Set both recovery variables through a secret manager or another protected
environment injection mechanism, then execute:

```bash
npm run admin:recover-primary
```

Do not put the recovery password in shell history or deployment logs. Clear the
temporary secret after the operation and change the password after sign-in.
If the company's Primary Super Admin reference or account identity is missing
or inconsistent, recovery stops without creating or transferring an account;
investigate the database and audit history through the approved database
operator process.

## Production database deployments

No Prisma migration files are currently checked into this repository. Do not
run `prisma db push`, `prisma migrate reset`, seed scripts, or ad-hoc destructive
SQL against production. The old sample/reset entry points are disabled.

For future schema work:

1. Use a sanitized development database and create a reviewed migration with
   `prisma migrate dev --create-only`.
2. Inspect the generated SQL for drops, truncations, destructive type changes,
   or unintended changes to users, employees, branches, departments, company
   records, and IT assets. Replace unsafe operations with an additive,
   backfill-safe migration.
3. Apply the migration to a staging copy and verify application behavior and
   record counts before production.
4. Take and verify a restorable production backup, then deploy only reviewed
   migrations with `prisma migrate deploy`.
5. Keep existing application records and legacy unused OTP/invitation database
   tables until a separately reviewed, non-destructive migration proves their
   removal safe.

The provisioning transaction uses a PostgreSQL transaction-scoped advisory lock
for setup, secondary account creation, status changes, and recovery. Ensure the
production database is PostgreSQL and that all application instances use the
same database.

## Production readiness checklist

- Set `DATABASE_URL` to the intended PostgreSQL database.
- Set a unique, high-entropy `NEXTAUTH_SECRET` and the externally reachable
  `NEXTAUTH_URL`.
- Do not configure SMTP for Super Admin setup or provisioning.
- Review the Primary Super Admin email and mobile number before initial setup.
- Verify the company initialization flag, primary user reference, role-level
  designation, and active Super Admin count after setup.
- Confirm production backups and restore procedures before deploying database
  migrations.
- Run `npm run lint` and `npm run build` in the release environment.
- Never run seed, reset, truncate, or sample-account utilities against
  production.
