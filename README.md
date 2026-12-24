# adityavenkatesh.com

An [Astro](https://astro.build) site. Pushing to `main` publishes it through GitHub Pages.

## Run it locally

Needs Node 22.23.4 or later.

```sh
npm install     # first time only
npm run dev     # http://localhost:4321, updates as you save
```

## Publish

```sh
git add -A
git commit -m "Say what changed"
git push
```

The Actions tab on GitHub shows the progress. If a build fails, the live site stays as it was. This repo is public, so drafts can be read here even though the site does not show them.

## Recipes

`src/content/writing/everything-you-can-embed.mdx` has a working example of everything below. See it at <http://localhost:4321/writing/everything-you-can-embed/> while `npm run dev` is running.

### New post

Create `src/content/writing/my-post.md`. The file name becomes the address, `/writing/my-post/`.

```md
---
title: My post
summary: One sentence for the list.
date: 2026-12-25
draft: true
---

Text goes here.
```

Delete the `draft` line to publish it. The Writing link and section appear on the site with the first published post.

### New project

The same, in `src/content/projects/`. Add `link: https://...` to show a link under the title.

### Image

Put the file in `src/assets/`. In any post:

```md
![Describe the image](../../assets/photo.jpg)
```

For a caption or full width, name the post `.mdx` instead of `.md`:

```mdx
import photo from '../../assets/photo.jpg';

<Figure src={photo} alt="Describe the image" caption="Optional" wide />
```

### Video

In an `.mdx` post:

```mdx
<Video src="https://www.youtube.com/watch?v=kCc8FmEb1nY" title="What the video is" />
```

For your own file, put it in `public/videos/` and use `src="/videos/clip.mp4"`. For other sites, paste their `<iframe>` code into the post.

### Code

Put it between lines of three backticks, with the language after the first three: ` ```python `.

### Interactive demo

Copy `public/demos/_template/` to `public/demos/my-demo/` and edit its `index.html`. In an `.mdx` post:

```mdx
<Demo name="my-demo" height={500} caption="Optional" wide />
```

A demo is a separate page, so its CSS and JavaScript cannot affect the site.

### Astro or React component

Put an Astro component in `src/components/`, import it in an `.mdx` post, and use it like a tag:

```mdx
import Chart from '../../components/Chart.astro';

<Chart />
```

For React, run `npx astro add react` once. Then import the `.jsx` or `.tsx` file and write `<Chart client:visible />`.

### Colours and fonts

Both are at the top of `src/styles/global.css`. Each colour is `light-dark(light, dark)`. The monogram in `public/favicon.svg` has its own copy of the ink colour.

### Resume

Replace `public/resume.pdf` and keep the file name.

### Home page panel

Swap `<Monogram size="large" />` in `src/pages/index.astro` for any component.
