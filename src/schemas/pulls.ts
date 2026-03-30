import { z } from "zod";
import { RepositoryOwnerSchema } from "./repos.js";
import { LabelSchema, MilestoneSchema } from "./issues.js";

const PullRequestRefSchema = z.object({
  label: z.string(),
  ref: z.string(),
  sha: z.string(),
  user: RepositoryOwnerSchema.nullable(),
});

export const PullRequestSchema = z.object({
  id: z.number(),
  node_id: z.string(),
  url: z.string(),
  html_url: z.string(),
  number: z.number(),
  title: z.string(),
  state: z.string(),
  locked: z.boolean(),
  user: RepositoryOwnerSchema.nullable(),
  body: z.string().nullable(),
  labels: z.array(LabelSchema),
  milestone: MilestoneSchema.nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  closed_at: z.string().nullable(),
  merged_at: z.string().nullable(),
  merge_commit_sha: z.string().nullable().optional(),
  draft: z.boolean().optional(),
  head: PullRequestRefSchema,
  base: PullRequestRefSchema,
  assignees: z.array(RepositoryOwnerSchema).optional(),
  requested_reviewers: z.array(RepositoryOwnerSchema).optional(),
});

export const PullRequestListItemSchema = PullRequestSchema;

export type PullRequest = z.infer<typeof PullRequestSchema>;
