# User guide

Crossvia stores notes as Markdown files in separate workspaces. Notes save as you edit; use the preview beside the editor to check formatting and links.

## Workspaces, notes, and folders

- Use the workspace selector in the sidebar to switch workspaces or create a separate one. Each workspace has its own notes, folders, projects, and settings.
- In **Notes**, select **New note** to create a note. The title field names the note; the Markdown editor holds its content. Titles become safe Markdown filenames, so for example `Meeting: 12/07` is stored with punctuation removed. Use the rename control beside a note in the sidebar to rename it.
- Create folders with the folder button, then create notes in a folder or move an existing note with the folder selector above the editor. Notes can also be dragged onto a folder in the sidebar.
- Search notes from the sidebar search field. It matches note titles, folder names, and note content.
- Import a `.md` file from the sidebar. Export the selected note with the download button above the editor. Markdown headings, lists, links, tables, and task lists can be written in the editor.
- Select a note color, or let its folder color apply. Rename or delete notes and folders from their sidebar controls. Only empty folders can be deleted.

## Link notes

Type `[[` in the Markdown editor to open note suggestions. Continue typing to filter; choose a suggestion with the mouse or use the arrow keys and press **Enter**. You can also write links directly:

```markdown
[[Project plan]]
[[Projects/Project-plan.md]]
[[Projects/Project-plan|the current plan]]
```

The target can be a note title or its path relative to the notes folder. A `.md` extension is optional. The text after `|` is the displayed label. Use a path when two notes have the same title. A link appears in the preview and in the note's **Connections** list when its target exists in the current workspace. Links do not cross workspaces.

Regular Markdown links work too:

```markdown
[Crossvia on GitHub](https://github.com/czantoine/crossvia)
```

## Mention people

Add people to a project's team, then type `@` in a note to choose a team member from suggestions. For example:

```markdown
Design review with @Alex Morgan
```

The mention is clickable in the preview and connects the note to that project team member in the graph. The name must match a member in one of the workspace's projects. Edit a team member to choose their color; it appears on their avatar and graph node.

## Projects and finances

Create a project from **Projects**, or convert the current note with **Create project from this note**. A project has a name, description, status, linked pages, tasks, team members, and financial entries. Link existing notes from the project's **Linked pages** section; linked notes remain editable as ordinary notes. You can add and check off tasks, set team roles and salaries, and choose a currency in workspace settings.

You can add project costs and revenue in the project form, or write finance commands in a linked note. Each command must be on its own line:

```text
/depense Hébergement | 24 | mensuel
/revenu Atelier | 500 | ponctuel
```

In English, use `/expense` and `/revenue`; frequencies can be `one-time`, `monthly`, or `annual` (or `ponctuel`, `mensuel`, `annuel`). The editor suggests commands after you type `/`. Entries parsed from a linked note appear in the project's ledger and stay in sync when you edit that note. Monthly amounts are projected across 12 months; annual and one-time amounts count once. Team salaries are included in projected costs.

## Explore the graph and settings

Open **Graph** to explore notes and their links. Select a node to open its note, drag nodes to arrange the view, and use the graph controls to zoom, filter, show orphans, and adjust the layout. Graph groups can be created from a name and a search query.

Workspace settings let you choose the interface language, light or dark theme, currency, and workspace name. These choices are saved separately for each workspace.
