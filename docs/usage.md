# User guide

Crossvia stores notes as Markdown files in separate workspaces. Notes save as you edit; use the preview beside the editor to check formatting and links.

## Workspaces, notes, and folders

- Use the workspace selector in the sidebar to switch workspaces or create a separate one. Each workspace has its own notes, folders, projects, and settings.
- In **Notes**, select **New note** to create a note. The title field names the note; the Markdown editor holds its content. Titles become safe Markdown filenames, so for example `Meeting: 12/07` is stored with punctuation removed. Use the rename control beside a note in the sidebar to rename it.
- Create folders with the folder button, then create notes in a folder or move an existing note with the folder selector above the editor. Notes can also be dragged onto a folder in the sidebar.
- Search notes from the sidebar search field. It matches note titles, folder names, and note content.
- Import a `.md` file from the sidebar. Export the selected note with the download button above the editor. Markdown headings, lists, links, tables, and task lists can be written in the editor.
- Select a note color, or let its folder color apply. Rename or delete notes and folders from their sidebar controls. Only empty folders can be deleted.

## Calendar and events

Open **Calendar** to see dated notes and events by month. Set a note's **Date** in the editor to place it on the calendar, or choose **New note for this day** in the agenda.

Choose **New event** to add a title, date, start and end time, and IANA time zone. The selected time zone defines the event's local clock time. Events can repeat daily, weekly, monthly, or yearly; optionally set a final date. Edit or delete an event from its agenda entry. Events are saved with the workspace and included in workspace backups.

## Link notes

Type `[[` in the Markdown editor to open note suggestions. Continue typing to filter; choose a suggestion with the mouse or use the arrow keys and press **Enter**. You can also write links directly:

```markdown
[[Project plan]]
[[Projects/Project-plan.md]]
[[Projects/Project-plan|the current plan]]
```

The target can be a note title or its path relative to the notes folder. A `.md` extension is optional. The text after `|` is the displayed label. Use a path when two notes have the same title. A link appears in the preview and in the note's **Connections** list when its target exists in the current workspace. Links do not cross workspaces.

To link a folder from a root note, use `[[folder:Folder name]]` or a path such as `[[folder:Projects/Research]]`. The folder appears connected to the note in **Graph**. Clicking the link in the preview opens the first note in that folder.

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

Create a project from **Projects**, or convert the current note with **Create project from this note**. A project has a name, description, status, linked pages, tasks, team members, and financial entries. Link existing notes from the project's **Linked pages** section; linked notes remain editable as ordinary notes. You can add and check off tasks, set team roles and salaries, and choose a currency in workspace settings. Edit a team member to add one planned bonus and its payout month; the payment is counted once in that month and shown separately in the project ledger and Budget.

You can add project costs and revenue in the project form, or write finance commands in a linked note. Each command must be on its own line:

```text
/depense 24,50 mensuel Hébergement
/revenu 500 ponctuel Atelier
/revenu Tennis 100 | mensuel | Tennis
/investissement 1200 24 Ordinateur
/dette 12000 350 Prêt équipement
```

In English, use `/expense`, `/revenue`, `/investment`, and `/debt`. For expenses and revenue, write `amount [frequency] label`; frequency can be `mensuel`/`monthly`, `annuel`/`annual`, or `ponctuel`/`one-time`, and defaults to one-time. Investment commands use `amount useful-life-in-months name` and start this month. Debt commands use `balance monthly-payment name`; use the form to set an interest rate. The editor suggests commands after you type `/`.

Use **Add financial command** beside the Markdown editor to build any of these four commands without typing the syntax. Choose the type and project; the form shows the relevant frequency, investment duration/start month, or debt payment/rate fields. Choosing **Create project from this note** creates and links a project for the command.

You can also put the label before the amount, as in `/revenu Tennis 100 | mensuel | Tennis`. The earlier pipe-separated format remains supported, including optional project and interest-rate fields, so existing notes continue to work. A converted note imports its finance commands into the new project; otherwise, link the note to a project. Linked note commands are reloaded into their project when the workspace opens and stay in sync when you edit the note.

Open **Budget** for a workspace-wide forecast with a duration you choose in months or years (up to 10 years) and a graph interval of daily or monthly. Set **Opening treasury** to the cash available at the start of the forecast; it is saved per workspace and defaults to zero. The projected closing treasury is the opening amount plus forecast net cash movement for the selected period and filters. Monthly and annual recurring amounts are spread across the forecast; one-time amounts count on the first forecast day. Daily mode starts today and spreads recurring amounts evenly over each calendar month; it is an accrual estimate, not the exact date money leaves or enters the account. Month-based events such as investment purchases and employee bonuses are placed on the first day of their scheduled month because their day is not recorded. Straight-line amortization is shown separately and is not added to cash spending. Filter by project, folder or subfolder, source note, category, HT/TTC display, and duration; filters update totals, chart, project comparison, and register. The chart labels dates and the forecast range, shows period cash-flow values on the left axis and cumulative values on the right, and displays exact values when hovering over or focusing a period. Longer horizons scroll horizontally. The cumulative line starts at the opening treasury.

Amounts already stored are treated as HT. Set the workspace VAT rate in Budget (20% by default) and choose HT or TTC to recalculate taxable revenues, expenses, and assets. When using **Add financial command**, choose whether an entered revenue, expense, or investment amount is HT or TTC; TTC input is converted to HT before it is saved. Payroll, bonuses, debt balances, and repayments are not VAT-adjusted. This is a planning estimate: VAT exemptions, recoverable input VAT, and VAT settlement dates are not modeled. Salaries use the entered monthly or annual gross amount; employer taxes and benefits are not estimated because they depend on country and contract. The register links each item back to its source note and project. Net assets are calculated as asset book value minus outstanding liabilities.

## Explore the graph and settings

Open **Graph** to explore notes and their links. Select a node to open its note, drag nodes to arrange the view, and use the graph controls to zoom, filter, show orphans, and adjust the layout. Graph groups can be created from a name and a search query.

Workspace settings let you choose the interface language, light or dark theme, currency, and workspace name. These choices are saved separately for each workspace.
