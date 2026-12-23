# Submission

Fill this in, commit it, and send your repo link to the trainer. The trainer copies the YAML block below into the module's learner list.

## About your team and the project

| | |
|---|---|
| Team | Team A |
| Repo | https://github.com/official-bs23/team-a-boipara-books (public) |
| Project | project-1 |
| Track | code |
| Stack | node (nestjs) in api/, react in web/, playwright in e2e/; OpenAPI in docs/api/openapi.yaml |

## For the learner list

Keep two spaces of indentation. Use `stack` for one app at the repo root, or `parts` for apps in folders.

```yaml
  - name: Team A
    repo: official-bs23/team-a-boipara-books
    project: project-1
    track: code
    parts:
      - folder: api
        stack: node
      - folder: web
        stack: react
      - folder: e2e
        stack: playwright
```

## Permitted stack names (short list)

| Kind | Names |
|---|---|
| Back end | node (express, nestjs), dotnet (asp.net, c#), php (laravel, symfony), go, rust, python (django, flask, fastapi), java (spring-boot), kotlin |
| Web | react (nextjs), vue (nuxt), angular, static (html) |
| Mobile | react-native (expo), flutter, android, ios (swift) |
| QA automation | playwright, cypress |

Back-end stacks must commit an OpenAPI document, for example docs/api/openapi.yaml.

## Before you send it

- [x] The repo is public and the last commit is before the deadline.
- [x] _bmad/ is committed and every business document names its BMAD agent.
- [x] No <...> template line is left in aidlc-docs/ or README.md.
- [x] README.md explains setup, usage and tests, and works as written.
- [x] The Postman collection, its environment files, the QA files, the deployment plan and the slides are committed.
- [x] Tests pass locally; no .env or secret is committed.
