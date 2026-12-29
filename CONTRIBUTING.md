# How we work

## Branches

| Branch                  | Purpose                                   | Starts from | Merges into          |
| ----------------------- | ----------------------------------------- | ----------- | -------------------- |
| `main`                  | What is live                              |             |                      |
| `develop`               | Finished work, ready for the next release | `main`      | `main`               |
| `feat/<issue>-<name>`   | A new feature                             | `develop`   | `develop`            |
| `bug/<issue>-<name>`    | A bug fix                                 | `develop`   | `develop`            |
| `docs/<issue>-<name>`   | Documents only                            | `develop`   | `develop`            |
| `chore/<issue>-<name>`  | Tools, setup and deployment               | `develop`   | `develop`            |
| `hotfix/<issue>-<name>` | An urgent fix for the live app            | `main`      | `main` and `develop` |

Example: `feat/12-employee-search`

## Steps

1. Open a GitHub issue that says when the work is done.
2. Create a branch with the issue number in its name.
3. Make small commits. Each one does one thing, and tests come with the code they test.
4. Open a pull request into `develop`. Aim for under 400 changed lines, not counting generated files.
5. Merge when the checks pass and Henil has reviewed it.
6. To release, open a pull request from `develop` into `main`.

Nobody commits directly to `main` or `develop`.
Pull requests use a merge commit, never a squash, so every small commit stays visible.

## Commit messages

`<type>: <what changed>`, with `Refs #<issue>` below.
Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`.

Commits written with Claude carry a `Co-Authored-By` line.
