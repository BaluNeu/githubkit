import { z } from "zod";
import { RepositoryOwnerSchema } from "./repos.js";

export const LabelSchema = z.object({
  id: z.number(),
  node_id: z.string(),
  url: z.string(),
  name: z.string(),
  color: z.string(),
  default: z.boolean(),
  description: z.string().nullable().optional(),
});

export const MilestoneSchema = z.object({
  id: z.number(),
  node_id: z.string(),
  number: z.number(),
  title: z.string(),
  description: z.string().nullable(),
  state: z.string(),
});

export const IssueSchema = z.object({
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
  assignees: z.array(RepositoryOwnerSchema).optional(),
  milestone: MilestoneSchema.nullable().optional(),
  comments: z.number().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  closed_at: z.string().nullable(),
  pull_request: z.object({
    url: z.string(),
    html_url: z.string(),
  }).optional(),
});

export const IssueListItemSchema = IssueSchema;

export type Label = z.infer<typeof LabelSchema>;
export type Milestone = z.infer<typeof MilestoneSchema>;
export type Issue = z.infer<typeof IssueSchema>;
