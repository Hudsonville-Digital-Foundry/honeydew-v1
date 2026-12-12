# Honeydew (version 1, archived)

> This is the first Honeydew, kept for reference and no longer developed. It's been replaced by **Honeydew 2**, a self-hosted rebuild on Laravel for Go: https://github.com/Hudsonville-Digital-Foundry/honeydew
>
> What changed and why: version 1 was planned as a hosted service with free and paid tiers, built as a Next.js app on Cloudflare Workers with separate workers for the API, notifications and Claude, and a sync engine to keep them in step. Honeydew 2 is one container and one SQLite file per household, puts rooms and things first, and makes handing the record to the next owner a free house file.
>
> This archive is released under the MIT license (see LICENSE), so you're free to take it and do what you want with it. Honeydew 2 is AGPL-3.0.

A home maintenance record: tasks, a maintenance schedule, documents, projects and contractors, all attached to the house. See `docs/ABOUT.md` for the original brief and `CLAUDE.md` for how the monorepo is laid out.

The project started from Rohit Soni's MIT-licensed electron-shadcn template (November 2025); none of that code remains in the final version.
