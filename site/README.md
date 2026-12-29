# deadvein site

```sh
pnpm install
pnpm dev
```

`pnpm build` writes a static site to `dist/`. Names and links come from `src/site.config.ts`: change `owner`, `domain`, `brew`, `port` or `tarball` there. To drop a way to install, delete its line from `methods`.

`public/install.sh` is written by `packaging/prepare.mjs`. Don't edit it here.

## Deploy

`pnpm run deploy` builds the site and publishes it to https://deadvein.console.so. It is a static Cloudflare Worker called `deadvein` on the Console Labs account, set up in `wrangler.jsonc`. It needs Node 22 and a Cloudflare login (`pnpm dlx wrangler@4.172.1 login`).

The mail field at the end posts to the Console Labs mail list. The list drops mail from a site it doesn't know, so the field stays hidden while `mailing` in `src/site.config.ts` is `false`. Turn it on once the list knows the domain.

## Where things are

- `src/parts/`: the sections of the page
- `src/parts/rules.ts`: the made-up apps in the playable list, and how a rule is decided
- `src/blood/body.ts`: the veins you can cut, the drops and the blood cells
- `src/blood/shaders.ts`: the heart, valve, germ, strip and hourglass, the same as in the app
- `src/blood/Stage.tsx`: the loop the drawings run on. It stops when they are off screen
- `public/og.png`: the picture shown when the link is shared
- `public/heart.png`: shown when the browser has no WebGL

People who ask for reduced motion get still pictures, and everything still works.

OpenMono is under the SIL Open Font License, included in `public/fonts/`.
