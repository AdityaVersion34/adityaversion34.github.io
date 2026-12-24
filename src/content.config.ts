import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const schema = z.object({
  title: z.string(),
  summary: z.string(),
  date: z.coerce.date(),
  draft: z.boolean().default(false),
  link: z.url().optional(),
});

export const collections = {
  projects: defineCollection({
    loader: glob({ base: './src/content/projects', pattern: '**/*.{md,mdx}' }),
    schema,
  }),
  writing: defineCollection({
    loader: glob({ base: './src/content/writing', pattern: '**/*.{md,mdx}' }),
    schema,
  }),
};
