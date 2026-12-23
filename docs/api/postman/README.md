# Postman files

| File | For |
|---|---|
| `boipara-books.postman_collection.json` | Every endpoint, with a test on each answer |
| `local.postman_environment.json` | `docker compose up` or `make dev`, with the demo people |
| `staging.postman_environment.json` | Staging, with the demo people; type the password |
| `production.postman_environment.json` | Production, reading only; type the emails and the password |

Nothing is deployed yet, so the staging and production addresses are placeholders ending in `.example`. Change `base_url` when they exist.

## Use

1. In Postman, import the four files and choose an environment.
2. Run the folder **1 Sign in**. It keeps one token for each person. A token lasts 15 minutes; run the folder again after that.
3. Send any request, or run the whole collection from top to bottom. Later requests use the ids that earlier ones saved.

Without Postman, while the API runs on port 3000:

```bash
cd docs/api/postman
npx newman@6 run boipara-books.postman_collection.json -e local.postman_environment.json
```

## Good to know

- **Passwords.** Only the local file has one: the demo password that is also in the main README. Type the others in Postman as a *current value*, and do not export or commit them. Tokens are kept only while Postman runs.
- **Production.** `writes_allowed` is `false` there, so the collection sends only sign-in, sign-out and read requests.
- **Data.** A run adds a customer, two enquiries that it closes again, and a test employee that it deactivates. It can run again on the same day. Approving the leave also moves the other open orders of Nusrat, as the shop's rule says.
- **Dates** are worked out for the day of the run, in Dhaka time.
- A new endpoint needs a request here too: a test in `api/` fails if one is missing.
