import { z } from "zod";

export const RepositoryOwnerSchema = z.object({
  login: z.string(),
  id: z.number(),
  node_id: z.string(),
  avatar_url: z.string(),
  url: z.string(),
  html_url: z.string(),
  type: z.string(),
});

export const RepositorySchema = z.object({
  id: z.number(),
  node_id: z.string(),
  name: z.string(),
  full_name: z.string(),
  owner: RepositoryOwnerSchema,
  private: z.boolean(),
  html_url: z.string(),
  description: z.string().nullable(),
  fork: z.boolean(),
  url: z.string(),
  created_at: z.string().nullable(),
  updated_at: z.string().nullable(),
  pushed_at: z.string().nullable(),
  homepage: z.string().nullable().optional(),
  size: z.number().optional(),
  stargazers_count: z.number().optional(),
  watchers_count: z.number().optional(),
  language: z.string().nullable().optional(),
  forks_count: z.number().optional(),
  open_issues_count: z.number().optional(),
  default_branch: z.string().optional(),
  archived: z.boolean().optional(),
  disabled: z.boolean().optional(),
  visibility: z.string().optional(),
  topics: z.array(z.string()).optional(),
});

export const RepositoryListItemSchema = RepositorySchema;

export type RepositoryOwner = z.infer<typeof RepositoryOwnerSchema>;
export type Repository = z.infer<typeof RepositorySchema>;
