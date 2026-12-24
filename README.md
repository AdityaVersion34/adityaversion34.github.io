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

For an SVG diagram, add `inline`. It can then use `currentColor` and `var(--accent)` and follow the light and dark themes. `src/assets/sample-diagram.svg` is an example.

### Video

In an `.mdx` post:

```mdx
<Video src="https://www.youtube.com/watch?v=kCc8FmEb1nY" title="What the video is" />
```

For your own file, put it in `public/videos/` and use `src="/videos/clip.mp4"`. Add `loop` for a silent clip that plays by itself while it is on screen, and `poster="/videos/clip.jpg"` for a still image to show first. For other sites, paste their `<iframe>` code into the post.

Shrink clips first. This makes a silent MP4, 1280 pixels wide:

```sh
ffmpeg -i original.mov -vf scale=1280:-2 -c:v libx264 -crf 26 -pix_fmt yuv420p -movflags +faststart -an public/videos/clip.mp4
```

GitHub refuses files over 100 MB, and a GitHub Pages site can be 1 GB at most. Put long videos on YouTube, or on a file host and use the full address as `src`.

### Chart

Put a CSV file with a header row in `src/data/`. In an `.mdx` post:

```mdx
import runs from '../../data/runs.csv?raw';

<Chart title="Loss by step" data={runs} x="step" y="loss" series="model" />
```

`x`, `y`, `series`, `label` and `error` are column names. Hovering shows the values.

| Setting            | What it does                                                             |
| ------------------ | ------------------------------------------------------------------------ |
| `type`             | `line` (the default), `step`, `dot` or `bar`                             |
| `series`           | One colour per value in this column, with a legend. Bars are grouped     |
| `label`            | Prints this column next to each point. Use the `y` column for the values |
| `error`            | Error bars of plus and minus this column                                 |
| `format`           | How to write y values: `.0%` for 0.42 as 42%, `,.1f` for one decimal     |
| `log`              | Adds a switch between a linear and a log scale                           |
| `xLabel`, `yLabel` | Axis names                                                               |
| `height`, `wide`   | Size                                                                     |

`data` also takes rows written in the post: `data={[{ step: 0, loss: 4.1 }, { step: 1000, loss: 2.6 }]}`. For any other kind of chart, make a demo.

### Side by side

```mdx
<Row wide>
  <Video src="/videos/a.mp4" title="First clip" caption="First" loop />
  <Video src="/videos/b.mp4" title="Second clip" caption="Second" loop />
</Row>
```

As many as fit go on one line, and they stack on phones. Put text in a `<div>`, with an empty line after `<div>` and before `</div>`.

### Tabs

```mdx
<Tabs>
  <Tab title="First">

  Text, charts, videos or anything else.

  </Tab>
  <Tab title="Second">

  More.

  </Tab>
</Tabs>
```

### Math

Write LaTeX between dollar signs, `$E = mc^2$`, or between lines of `$$` for a separate equation. Write a real dollar sign as `\$`.

### ASCII animation

Create `src/ascii/wave.ts` with a function that gets the time in seconds and returns the frame as text:

```ts
export default function wave(t: number): string {
  return Array.from({ length: 60 }, (_, i) => (Math.sin(i / 4 - t * 3) > 0 ? '#' : '.')).join('');
}
```

Keep every frame the same size. In an `.mdx` post:

```mdx
<Ascii name="wave" title="A wave moving to the right" caption="Optional" />
```

`src/ascii/donut.ts` is a full example. The animation runs only while it is on screen.

### Code

Put it between lines of three backticks, with the language after the first three: ` ```python `.

### Interactive demo

For anything else: canvas, WebGL, sliders, simulations. Copy `public/demos/_template/` to `public/demos/my-demo/` and edit its `index.html`. In an `.mdx` post:

```mdx
<Demo name="my-demo" height={500} caption="Optional" wide />
```

Use `height="auto"` when the demo is as tall as its content, such as text that wraps on phones.

A demo is a separate page, so its CSS and JavaScript cannot affect the site, and it can load any library. `public/demos/synced-video/` is a second one to copy: a video with notes that follow it.

### Astro or React component

Put an Astro component in `src/components/`, import it in an `.mdx` post, and use it like a tag:

```mdx
import Chart from '../../components/Chart.astro';

<Chart />
```

For React, run `npx astro add react` once. Then import the `.jsx` or `.tsx` file and write `<Chart client:visible />`.

### Colours and fonts

Both are at the top of `src/styles/global.css`. Each colour is `light-dark(light, dark)`. Charts use `--c1` to `--c6`. Demos have their own copy of the colours in `public/demos/demo.css`, and the monogram in `public/favicon.svg` has its own ink colour.

### Resume

Replace `public/resume.pdf` and keep the file name.

### Home page panel

It shows a picture made of text characters, lit by the visitor's pointer: a cavern in the dark theme, a sunrise in the light one. If there are several for a theme, each visit gets a random one.

A scene has two parts:

- `scripts/scenes/cavern.mjs` describes the shapes. After changing it, run `npm run bake -- cavern` to update `src/scenes/cavern.relief`.
- `src/scenes/cavern.ts` sets the light, the colours, the little people, and where the light rests. Changes show at once.

To add a scene, make both files, then add it to the list in `src/scenes/index.ts`.

To use something else for the panel, swap `<Scene />` in `src/pages/index.astro` for any component.
