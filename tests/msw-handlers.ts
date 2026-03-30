import { http, HttpResponse } from "msw";

const BASE = "https://api.github.com";

/** Minimal fixture data reused across tests */
export const fixtures = {
  owner: {
    login: "octocat",
    id: 1,
    node_id: "MDQ6VXNlcjE=",
    avatar_url: "https://github.com/images/error/octocat_happy.gif",
    url: `${BASE}/users/octocat`,
    html_url: "https://github.com/octocat",
    type: "User",
  },
  repo: {
    id: 1296269,
    node_id: "MDEwOlJlcG9zaXRvcnkxMjk2MjY5",
    name: "Hello-World",
    full_name: "octocat/Hello-World",
    owner: {} as Record<string, unknown>, // filled below
    private: false,
    html_url: "https://github.com/octocat/Hello-World",
    description: "This your first repo!",
    fork: false,
    url: `${BASE}/repos/octocat/Hello-World`,
    created_at: "2011-01-26T19:01:12Z",
    updated_at: "2011-01-26T19:14:43Z",
    pushed_at: "2011-01-26T19:06:43Z",
  },
  issue: {
    id: 1,
    node_id: "MDU6SXNzdWUx",
    url: `${BASE}/repos/octocat/Hello-World/issues/1`,
    html_url: "https://github.com/octocat/Hello-World/issues/1",
    number: 1,
    title: "Found a bug",
    state: "open",
    locked: false,
    user: {} as Record<string, unknown>,
    body: "Something is broken",
    labels: [],
    comments: 0,
    created_at: "2011-04-22T13:33:48Z",
    updated_at: "2011-04-22T13:33:48Z",
    closed_at: null,
  },
  pullRequest: {
    id: 1,
    node_id: "MDExOlB1bGxSZXF1ZXN0MQ==",
    url: `${BASE}/repos/octocat/Hello-World/pulls/1`,
    html_url: "https://github.com/octocat/Hello-World/pull/1",
    number: 1,
    title: "Amazing new feature",
    state: "open",
    locked: false,
    user: {} as Record<string, unknown>,
    body: "Please pull these awesome changes",
    labels: [],
    created_at: "2011-01-26T19:01:12Z",
    updated_at: "2011-01-26T19:01:12Z",
    closed_at: null,
    merged_at: null,
    draft: false,
    head: {
      label: "octocat:new-topic",
      ref: "new-topic",
      sha: "6dcb09b5b57875f334f61aebed695e2e4193db5e",
      user: {} as Record<string, unknown>,
    },
    base: {
      label: "octocat:main",
      ref: "main",
      sha: "6dcb09b5b57875f334f61aebed695e2e4193db5e",
      user: {} as Record<string, unknown>,
    },
  },
  user: {
    login: "octocat",
    id: 1,
    node_id: "MDQ6VXNlcjE=",
    avatar_url: "https://github.com/images/error/octocat_happy.gif",
    url: `${BASE}/users/octocat`,
    html_url: "https://github.com/octocat",
    type: "User",
    name: "monalisa octocat",
    company: "GitHub",
    blog: "https://github.com/blog",
    location: "San Francisco",
    email: "octocat@github.com",
    bio: "There once was...",
    public_repos: 2,
    public_gists: 1,
    followers: 20,
    following: 0,
    created_at: "2008-01-14T04:33:35Z",
    updated_at: "2008-01-14T04:33:35Z",
  },
};

// Wire up owner references
fixtures.repo.owner = { ...fixtures.owner };
fixtures.issue.user = { ...fixtures.owner };
fixtures.pullRequest.user = { ...fixtures.owner };
fixtures.pullRequest.head.user = { ...fixtures.owner };
fixtures.pullRequest.base.user = { ...fixtures.owner };

/** Default happy-path handlers */
export const handlers = [
  // Repos
  http.get(`${BASE}/repos/:owner/:repo`, ({ params }) => {
    return HttpResponse.json({ ...fixtures.repo, name: params["repo"], full_name: `${params["owner"]}/${params["repo"]}` });
  }),
  http.get(`${BASE}/users/:owner/repos`, () => {
    return HttpResponse.json([fixtures.repo]);
  }),
  http.get(`${BASE}/user/repos`, () => {
    return HttpResponse.json([fixtures.repo]);
  }),
  http.post(`${BASE}/user/repos`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...fixtures.repo, name: body["name"], full_name: `octocat/${body["name"]}` }, { status: 201 });
  }),
  http.patch(`${BASE}/repos/:owner/:repo`, () => {
    return HttpResponse.json(fixtures.repo);
  }),
  http.delete(`${BASE}/repos/:owner/:repo`, () => {
    return new HttpResponse(null, { status: 204 });
  }),

  // Issues
  http.get(`${BASE}/repos/:owner/:repo/issues/:number`, () => {
    return HttpResponse.json(fixtures.issue);
  }),
  http.get(`${BASE}/repos/:owner/:repo/issues`, () => {
    return HttpResponse.json([fixtures.issue]);
  }),
  http.post(`${BASE}/repos/:owner/:repo/issues`, async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...fixtures.issue, title: body["title"] }, { status: 201 });
  }),

  // Pulls
  http.get(`${BASE}/repos/:owner/:repo/pulls/:number`, () => {
    return HttpResponse.json(fixtures.pullRequest);
  }),
  http.get(`${BASE}/repos/:owner/:repo/pulls`, () => {
    return HttpResponse.json([fixtures.pullRequest]);
  }),

  // Users
  http.get(`${BASE}/user`, () => {
    return HttpResponse.json(fixtures.user);
  }),
  http.get(`${BASE}/users/:username`, ({ params }) => {
    return HttpResponse.json({ ...fixtures.user, login: params["username"] });
  }),
];
