# Christmas exchange gift

A leader starts a group, members join by link, the leader confirms the list, and everyone privately opens the name they drew.

## Set up

1. Create a Supabase project used only for this app.
2. Apply the database migration:
   ```
   supabase login
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```
   Supabase CLI v3 needs `supabase db push --remote` instead. Afterwards, check the dashboard's Security Advisor.
3. Copy `.env.example` to `.env.local` and fill in the two values. Never commit that file.
4. Run `npm install`, then `npm run dev`.

To deploy, import the repo in Vercel and add the same two values as environment variables.

## Tests

Tests need PostgreSQL installed, not Supabase or Docker. Each run makes a temporary database and deletes it. Set `PG_BIN` if Postgres is not on your PATH.

```
npm run lint
npm run typecheck
npm test
npm run build && npm run test:e2e
```

Screenshots are saved in `test-results/screens`.

## Who can see what

- The app shows a match only to its giver, on the phone and browser they joined with. Anyone holding that unlocked phone can open it. The leader sees names and counts.
- Matches are stored as plain IDs. Anyone who can open the Supabase project can work out the pairs.
- A leader could misuse a member's sign-in link to open their gift. The member would see a permanent notice that a link was used.
