---
trigger: always_on
description: Git and GitHub branching golden rule — protect main, work from dev, and create feature branches from dev.
---

# Git & GitHub Branching Golden Rule

This repository uses a strict two-branch model: `main` and `dev`.

## Non-Negotiable Rules

1. **Never touch `main`**:
   - Do not make commits directly on `main`.
   - Do not edit, merge, rebase, or reset `main`.
   - Before making any code changes or commits, check the current branch (`git branch --show-current`). If the active branch is `main`, stop immediately and switch to `dev` or create a feature branch from `dev`.

2. **Never push to `main`**:
   - Never run `git push origin main` (or any push targeting `main`, including force pushes).
   - Changes reach `main` only through an explicit, human-approved release process (e.g., a Pull Request from `dev` to `main`).

3. **Two permanent branches (`main` and `dev`)**:
   - `main`: Protected production branch. Read-only for agents.
   - `dev`: Main development and integration branch.

4. **All features branch from `dev`**:
   - Every new feature, fix, or change must be developed in its own dedicated branch created from `dev` (e.g., `feature/<short-description>`, `fix/<short-description>`).
   - Always create feature branches from an up-to-date `dev`:
     ```bash
     git checkout dev
     git pull origin dev
     git checkout -b feature/<feature-name>
     ```
   - Pull Requests and merges for feature branches must target `dev`, never `main`.
