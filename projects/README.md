# Projects hosted in this repository

Each folder here is a complete Cronologia project, with the same files a project
repository has: `data/`, `build.js`, `src/`, `scripts/`, `test/`, `AGENTS.md`.
It is served at `https://cronologia.github.io/<id>/`, the address it keeps if it
later moves to a repository of its own. No page or link changes when it moves.

## Add a project

1. From a current checkout of `cronologia/core`:
   `tools/new-project.sh --hosted ../cronologia.github.io/projects/<id> "#accent" "#dark" "#soft"`
2. Write the data and the project's own `README.md`, `AGENTS.md` and `context.md`
   (skill `bootstrap-project`, steps 1, 3 and 4).
3. In the project folder, run `node scripts/archive-refs.js`.
4. Until the portal lists it, the project is a **draft**: it is built and tested,
   but not published. To publish, add it to `PROJECTS` in `build-chronology.js`,
   to a group in `build-index.js` (card, colour, translations), and to the table
   in the main `README.md`.
5. `node build-projects.js && node build-chronology.js && node build-index.js && node --test`.
   Commit the project, `/<id>/` and the portal's pages together.

## Work on a project

Edit inside `projects/<id>/`, never in `/<id>/`: that folder is generated, and the
tests fail when it is out of date. The shared skills are the ones in this
repository's `.claude/skills/`; a hosted project carries no copy.

`projects.yml` checks every hosted project on each pull request. `projects-weekly.yml`
archives new references and reports dead links. The workflows inside a project's
own `.github/` do not run here. They start working when it moves.

## Move a project to its own repository

1. The owner creates the empty repository `cronologia/<id>`.
2. Take the folder with its history, and add what a hosted project leaves out:

   ```sh
   git subtree split --prefix=projects/<id> -b <id>-main
   git clone . ../<id> --branch <id>-main --single-branch && cd ../<id>
   git branch -m main
   python3 ../core/tools/sync-skills.py .
   node scripts/validate-data.js && node build.js && node --test
   git add -A && git commit -m "Move out of the portal repository"
   git remote set-url origin https://github.com/cronologia/<id>.git
   git push -u origin main
   ```

3. The owner enables Pages on it (Source: GitHub Actions). Wait for the first deploy.
4. Here, delete `projects/<id>/` and `/<id>/` in one commit. The portal then
   reads the project from its new repository without any other change.
