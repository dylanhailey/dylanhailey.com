# dylanhailey.com

Personal blog and project showcase. Fully static build, deployed on Cloudflare Pages.

Built with [Astro](https://astro.build) on the [AstroPaper](https://github.com/satnaing/astro-paper) theme (MIT).

## Development

```sh
npm ci
npm run dev      # dev server at localhost:4321
npm run build    # production build to dist/
npm run test:site # desktop and mobile checks against dist/ using Chrome
npm run preview  # preview the production build
```

Use Node 24 LTS for development and Cloudflare Pages builds (see `.nvmrc`). Astro requires at least Node 22.23.4.

## Content

- Posts live in `src/content/posts/` as Markdown with frontmatter; every post declares a `category` (`security | travel | finance | projects`), defined in `src/data/categories.ts`.
- The Releases page is driven by `src/data/repos.ts`; repo language is fetched from the GitHub API at build time.
- Site settings (title, socials, features) live in `astro-paper.config.ts`.

## Publishing and security

- Keep private drafts outside this public repository. Setting `draft: true` excludes a post from the site, but anyone can read committed source files.
- Use bundled scripts to comply with the policy in `public/_headers`. The production build checks the emitted script tags and opts them out of Cloudflare Rocket Loader.
- Dependabot checks npm and GitHub Actions weekly. Review updates before merging. On public repositories, GitHub Actions runs lint, a production build, browser tests, and a lockfile audit that fails on critical advisories. Pull requests also check for new high or critical findings.
- The browser tests use an installed Google Chrome and block external requests. Run `npm run test:site -- --live` after deployment to repeat them on the public domain, including Cloudflare's email handling.
