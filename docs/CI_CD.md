# CI and CD in QUALT

## Before a merge

Open a pull request into `main` and look at **Checks**. Each new commit runs
[CI](../.github/workflows/ci.yml) again.

| Check | What it tells us |
| --- | --- |
| Django and PostgreSQL | Django starts, no migration file is missing, all migrations work on a new PostgreSQL 17 database, and the tests pass. |
| React build | The same locked dependencies and React source build with Node.js 24 on Ubuntu, Windows and macOS. |

The database exists only for this job. Django uses a separate test database
and [test settings](../backend/config/test_settings.py) to speed up password
hashing for temporary accounts. The application keeps its own password settings.
The three builds check compilation. A reviewer should still try the changed screen.

If a check fails, open its log, fix the problem on the same branch and push.
Ask a teammate to review the change before merging.

## After a merge

A push to `main` starts [CD](../.github/workflows/cd.yml). It runs the same
checks on the new commit. If they pass, Docker builds the existing Django
image and [adds the compiled React files](../.github/Dockerfile).
The job checks that the page exists, then publishes the image to GitHub
Container Registry. The tag identifies the exact commit.

```text
ghcr.io/mrtemroztrk/qualt-sis:sha-<full-commit-id>
```

Only the publish job can write packages. The image contains no running database.
The workflow does not deploy to a VPS or change a live database.

## Show the team

1. Open a pull request and point out the database check and three React builds.
2. Open the Django log to show the migrations and the test count.
3. After a reviewed merge, open **Actions → CD** and match the package tag to the commit.

## Repository settings

Once CI is on `main`, a maintainer can require a pull request, one approval
and the four CI checks in the branch rules for `main`. Select the checks from
the first successful PR run. Leave the publish job out of the required checks
because it runs only after a push to `main`. Update older pull requests so
that they also run CI.
