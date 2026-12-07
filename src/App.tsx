import GraphCanvas from './GraphCanvas'
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type DragEvent,
  type MouseEvent,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Download,
  FilePlus2,
  FileText,
  Folder,
  FolderKanban,
  FolderPlus,
  GitFork,
  Menu,
  Moon,
  Network,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sun,
  Tag,
  Trash2,
  Upload,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import "./App.css";

type Locale = "en" | "fr";
type View = "notes" | "projects" | "graph" | "statistics";
type Theme = "light" | "dark";
type Space = { id: string; name: string; icon: string };
type Note = {
  id: string;
  title: string;
  folder: string;
  content: string;
  updated: string;
  color: string;
  filePath?: string;
};
type Entry = {
  id: string;
  label: string;
  amount: number;
  kind: "expense" | "revenue";
  frequency?: "one-time" | "monthly" | "annual";
  sourceNoteId?: string;
};
type Task = { id: string; text: string; done: boolean };
type MemberDetails = {
  role: string;
  salaryAmount: number;
  salaryFrequency: "monthly" | "annual";
  noteIds: string[];
  color: string;
};
type MemberEditDraft = {
  name: string;
  role: string;
  salaryAmount: string;
  salaryFrequency: "monthly" | "annual";
  noteIds: string[];
  color: string;
};
type CompletionItem = { id: string; label: string; detail: string; value: string; search?: string };
type CompletionState = { kind: "person" | "note" | "finance"; query: string; start: number; selectedIndex: number };
type GraphPoint = { x: number; y: number };
type Project = {
  id: string;
  name: string;
  description: string;
  status: string;
  members: string[];
  memberDetails?: MemberDetails[];
  entries: Entry[];
  tasks: Task[];
  icon?: string;
  noteIds?: string[];
  sourceNoteId?: string;
};
type TaggedPerson = {
  id: string;
  name: string;
  memberIndex: number;
  project: Project;
  details: MemberDetails;
};
type Workspace = {
  notes: Note[];
  projects: Project[];
  folders: string[];
  folderColors: Record<string, string>;
  graphPositions: Record<string, GraphPoint>;
  workspaceName: string;
  workspaceIcon?: string;
  settings: { locale: Locale; theme: Theme; currency: string };
};
type UpdateStatus = {
  enabled: boolean;
  latestVersion: string | null;
  updateAvailable: boolean;
};

const updateCheckIntervalMs = 24 * 60 * 60 * 1000;
const dismissedUpdateStorageKey = "crossvia-dismissed-update";

const emojiOptions = [
  "📁", "🗂️", "🧭", "🧠", "💡", "✨", "🎯", "📌", "📝", "📚", "📖", "🔖",
  "🚀", "🛰️", "🛠️", "⚙️", "💻", "📱", "🔬", "🧪", "🧬", "📊", "📈", "💰",
  "🎨", "🖌️", "🎭", "🎬", "🎵", "🎧", "📷", "🎤", "🎹", "🧩", "🕹️", "🎮",
  "🌱", "🍃", "🌍", "🌊", "🌤️", "🔥", "🌙", "🌻", "🏡", "🏗️", "🤝", "🏆",
];
const noteColorOptions = [
  { value: "mint", hex: "#79818a", english: "Graphite", french: "Gris graphite" },
  { value: "blue", hex: "#7195bd", english: "Blue", french: "Bleu" },
  { value: "coral", hex: "#d78a72", english: "Coral", french: "Corail" },
  { value: "yellow", hex: "#c6a755", english: "Yellow", french: "Jaune" },
  { value: "violet", hex: "#9b8cb5", english: "Violet", french: "Violet" },
  { value: "pink", hex: "#c7809e", english: "Pink", french: "Rose" },
] as const;

function noteColorHex(value: string) {
  return noteColorOptions.find((option) => option.value === value)?.hex ?? noteColorOptions[0].hex;
}

function normalizedLinkTarget(value: string) {
  let decoded = value.split("|")[0].split("#")[0].trim().replace(/\\/g, "/");
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep malformed percent-encoding as literal link text.
  }
  return decoded.replace(/\.md$/i, "").toLocaleLowerCase();
}

function resolveNoteLink(target: string, notes: Note[]) {
  const normalized = normalizedLinkTarget(target);
  const basename = normalized.split("/").pop()?.replace(/[-_]+/g, " ") ?? normalized;
  return notes.find((note) => normalizedLinkTarget(note.filePath ?? "") === normalized)
    ?? notes.find((note) => note.title.toLocaleLowerCase() === normalized)
    ?? notes.find((note) => note.title.toLocaleLowerCase() === basename);
}

const starter: Workspace = {
  workspaceName: "My workspace",
  folders: [],
  folderColors: {},
  graphPositions: {},
  settings: { locale: "en", theme: "light", currency: "USD" },
  notes: [],
  projects: [],
};

const words = {
  en: {
    notes: "Notes",
    projects: "Projects",
    graph: "Graph",
    statistics: "Statistics",
    search: "Search notes...",
    yourNotes: "YOUR NOTES",
    projectPages: "PROJECT PAGES",
    noProjectNotes: "No pages linked to this project yet",
    noNotesYet: "No notes yet",
    newNote: "New note",
    newProjectNote: "New project note",
    untitled: "Untitled note",
    saved: "Saved on this device",
    today: "Today",
    markdown: "Markdown",
    livePreview: "Live preview",
    connections: "Connections",
    noConnections: "No linked notes yet",
    updated: "Updated",
    newProject: "New project",
    overview: "Project overview",
    team: "Team",
    addPerson: "Add a person",
      memberName: "Name",
      memberRole: "Role",
      salaryAmount: "Salary",
      salaryFrequency: "Salary frequency",
      teamSalary: "Team salary",
    finances: "Finances",
    projectedRevenue: "Projected revenue",
    costs: "Total costs",
    net: "Net projection",
    addLine: "Add line item",
    lineName: "Expense or revenue name",
    amount: "Amount",
    expense: "Expense",
    revenue: "Revenue",
    emptyProject: "Create a project to bring a plan to life.",
    notesCount: "notes",
    linksCount: "links",
    graphHint: "Select a page to open it",
    titlePlaceholder: "Give this page a title...",
    contentPlaceholder: "Start writing in Markdown...",
    peopleSuggestions: "People",
    noteSuggestions: "Pages",
    financeExpense: "Add an expense",
    financeRevenue: "Add revenue",
    financeCommands: "Budget commands",
    financeSyntax: "label | amount | one-time / monthly / annual",
    editInNote: "Edit in source note",
    taggedPeople: "Tagged people",
    projectPlaceholder: "Project name",
    descriptionPlaceholder: "What is this project about?",
    memberPlaceholder: "Name or email",
    linePlaceholder: "What is this for?",
    noResults: "No notes found",
    remove: "Delete note",
    projectStatus: "Project status",
    planningStatus: "Planning",
    progressStatus: "In progress",
    completedStatus: "Completed",
    onHoldStatus: "On hold",
    deleteProject: "Delete project",
    confirmDeleteProject: "Delete this project? Its linked notes will be kept.",
    editTask: "Edit task",
    removeTask: "Remove task",
    editEntry: "Edit line item",
    removeEntry: "Remove line item",
    editMember: "Edit member",
    memberColor: "Member color",
    removeMember: "Remove member",
    unlinkNote: "Unlink note",
    hideMenu: "Close navigation",
    showMenu: "Open navigation",
    light: "Light mode",
    dark: "Dark mode",
    language: "Language",
    noEntries: "Add a cost or revenue to see your projection.",
    workspace: "Workspace",
    newSpace: "New space",
    spaceName: "Space name",
    createSpace: "Create space",
    startHere: "Your second brain, in good company.",
    toProject: "Turn into project",
    tasks: "Tasks",
    addTask: "Add task",
    taskPlaceholder: "Add a task or milestone...",
    sourceNote: "Source note",
    projectionPeriod: "12-month projection",
    frequency: "Frequency",
    oneTime: "One-time",
    monthly: "Monthly",
    annual: "Annual",
    forecast: "12-month forecast",
    plannedCosts: "One-time + recurring",
    mainNavigation: "Main navigation",
    clearSearch: "Clear search",
    graphEyebrow: "YOUR IDEAS, IN CONTEXT",
    statisticsEyebrow: "WORKSPACE AT A GLANCE",
    projectEyebrow: "FROM IDEA TO DELIVERY",
    tasksEyebrow: "MAKE IT HAPPEN",
    teamEyebrow: "WORKING TOGETHER",
    selectedPage: "Selected page",
    linkedPage: "Linked page",
    folderHierarchy: "Folder hierarchy",
    statisticsNoteLinks: "Note links",
    statisticsLinkedNotes: "Linked notes",
    statisticsFolders: "Folders",
    statisticsTopConnected: "Most connected notes",
    statisticsFolderBreakdown: "Folder activity",
    statisticsNoConnected: "No linked notes yet",
    statisticsNoFolders: "No folders yet",
    statisticsNoteSingular: "note",
    statisticsLinkSingular: "link",
    statisticsLinks: "links",
    folderDirection: "Folder link direction",
    towardRoot: "Toward root",
    towardNotes: "Toward notes",
    graphDescription: "Connected notes graph",
    projectLead: "Project lead",
    contributor: "Contributor",
    word: "words",
    loading: "Opening workspace...",
    saving: "Saving to Markdown files...",
    saveError: "Could not save changes.",
    updateAvailable: "Crossvia {version} is available.",
    updateInstructions: "Update instructions",
    dismissUpdate: "Dismiss update notice",
    createFolder: "New folder",
    folderName: "Folder name",
    renameFolder: "Rename folder",
      renameNote: "Rename note",
    deleteFolder: "Delete empty folder",
    importMarkdown: "Import Markdown file",
    downloadMarkdown: "Download Markdown file",
    save: "Save",
    cancel: "Cancel",
    workspaceName: "Workspace name",
    renameWorkspace: "Rename workspace",
    currency: "Currency",
    moveToFolder: "Move to folder",
    unfiled: "Root",
    folderColor: "Folder color",
    resetFolderColor: "Use automatic folder color",
    noteColor: "Note color",
    deleteWorkspace: "Delete workspace",
    confirmDeleteWorkspace: "Delete workspace \"{name}\" and all of its notes? This cannot be undone.",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    resetGraph: "Reset graph view",
    refreshGraph: "Refresh graph layout",
    filterNotes: "Filter graph notes",
    filterPlaceholder: "Filter pages or folders...",
    playTimeline: "Play visual timeline",
    pauseTimeline: "Pause visual timeline",
    resetTimeline: "Reset visual timeline",
    fullscreen: "Open graph fullscreen",
    exitFullscreen: "Exit fullscreen",
    filters: "Filters",
    resetFilters: "Reset filters",
    closeFilters: "Close filters",
    keywords: "Keywords",
    attachments: "Attachments",
    collaborators: "Collaborators",
    orphans: "Orphans",
    noGraphResults: "No notes match these filters.",
    showAllNotes: "Show all notes",
    groups: "Groups",
    newGroup: "New group",
    removeGroup: "Remove group",
    groupName: "Group name",
    groupQuery: "Search query",
    filterGroup: "Filter to group",
    display: "Display",
    arrows: "Arrows",
    textFade: "Text fade threshold",
    nodeSize: "Node size",
    linkThickness: "Link thickness",
    forces: "Forces",
    centralForce: "Central force",
    repulsionForce: "Repulsion force",
    linkForce: "Link force",
    linkDistance: "Link distance",
    projectIcon: "Project icon",
    workspaceIcon: "Workspace icon",
    chooseEmoji: "Choose an emoji",
    resetEmoji: "Use default icon",
    switchProject: "Switch project",
    linkedPages: "Linked pages",
    attachNote: "Link a page",
    noLinkedPages: "No pages linked yet",
    linkedProjects: "Related projects",
    openProject: "Open project",
  },
  fr: {
    notes: "Notes",
    projects: "Projets",
    graph: "Graphe",
    statistics: "Statistiques",
    search: "Rechercher des notes...",
    yourNotes: "VOS NOTES",
    projectPages: "PAGES DU PROJET",
    noProjectNotes: "Aucune page liée à ce projet pour le moment",
    noNotesYet: "Aucune note pour le moment",
    newNote: "Nouvelle note",
    newProjectNote: "Nouvelle note du projet",
    untitled: "Note sans titre",
    saved: "Enregistré sur cet appareil",
    today: "Aujourd’hui",
    markdown: "Markdown",
    livePreview: "Aperçu en direct",
    connections: "Connexions",
    noConnections: "Aucune note liée pour le moment",
    updated: "Modifié",
    newProject: "Nouveau projet",
    overview: "Vue du projet",
    team: "Équipe",
    addPerson: "Ajouter une personne",
      memberName: "Nom",
      memberRole: "Rôle",
      salaryAmount: "Salaire",
      salaryFrequency: "Période du salaire",
      teamSalary: "Salaires de l’équipe",
    finances: "Finances",
    projectedRevenue: "Revenus prévus",
    costs: "Coûts totaux",
    net: "Prévision nette",
    addLine: "Ajouter une ligne",
    lineName: "Nom de la dépense ou du revenu",
    amount: "Montant",
    expense: "Dépense",
    revenue: "Revenu",
    emptyProject: "Créez un projet pour donner vie à une idée.",
    notesCount: "notes",
    linksCount: "liens",
    graphHint: "Sélectionnez une page pour l’ouvrir",
    titlePlaceholder: "Donnez un titre à cette page...",
    contentPlaceholder: "Commencez à écrire en Markdown...",
    peopleSuggestions: "Personnes",
    noteSuggestions: "Pages",
    financeExpense: "Ajouter une dépense",
    financeRevenue: "Ajouter un revenu",
    financeCommands: "Commandes financières",
    financeSyntax: "libellé | montant | ponctuel / mensuel / annuel",
    editInNote: "Modifier dans la note source",
    taggedPeople: "Personnes mentionnées",
    projectPlaceholder: "Nom du projet",
    descriptionPlaceholder: "Quel est l’objectif de ce projet ?",
    memberPlaceholder: "Nom ou e-mail",
    linePlaceholder: "À quoi correspond cette ligne ?",
    noResults: "Aucune note trouvée",
    remove: "Supprimer la note",
    projectStatus: "Statut du projet",
    planningStatus: "Planification",
    progressStatus: "En cours",
    completedStatus: "Terminé",
    onHoldStatus: "En pause",
    deleteProject: "Supprimer le projet",
    confirmDeleteProject: "Supprimer ce projet ? Les notes associées seront conservées.",
    editTask: "Modifier la tâche",
    removeTask: "Supprimer la tâche",
    editEntry: "Modifier la ligne",
    removeEntry: "Supprimer la ligne",
    editMember: "Modifier le membre",
    memberColor: "Couleur du collaborateur",
    removeMember: "Retirer le membre",
    unlinkNote: "Délier la note",
    hideMenu: "Fermer la navigation",
    showMenu: "Ouvrir la navigation",
    light: "Mode clair",
    dark: "Mode sombre",
    language: "Langue",
    noEntries: "Ajoutez un coût ou un revenu pour voir votre prévision.",
    workspace: "Espace",
    newSpace: "Nouvel espace",
    spaceName: "Nom de l’espace",
    createSpace: "Créer l’espace",
    startHere: "Vos idées, enfin reliées entre elles.",
    toProject: "Créer un projet depuis cette note",
    tasks: "Tâches",
    addTask: "Ajouter une tâche",
    taskPlaceholder: "Ajouter une tâche ou une étape...",
    sourceNote: "Note source",
    projectionPeriod: "Prévision sur 12 mois",
    frequency: "Fréquence",
    oneTime: "Ponctuel",
    monthly: "Mensuel",
    annual: "Annuel",
    forecast: "Prévision 12 mois",
    plannedCosts: "Ponctuel + récurrent",
    mainNavigation: "Navigation principale",
    clearSearch: "Effacer la recherche",
    graphEyebrow: "VOS IDÉES, EN CONTEXTE",
    statisticsEyebrow: "VUE D’ENSEMBLE DE L’ESPACE",
    projectEyebrow: "DE L’IDÉE À LA RÉALISATION",
    tasksEyebrow: "PASSER À L’ACTION",
    teamEyebrow: "COLLABORATION",
    selectedPage: "Page sélectionnée",
    linkedPage: "Page liée",
    folderHierarchy: "Hiérarchie des dossiers",
    statisticsNoteLinks: "Liens entre notes",
    statisticsLinkedNotes: "Notes reliées",
    statisticsFolders: "Dossiers",
    statisticsTopConnected: "Notes les plus liées",
    statisticsFolderBreakdown: "Activité des dossiers",
    statisticsNoConnected: "Aucun lien entre notes",
    statisticsNoFolders: "Aucun dossier",
    statisticsNoteSingular: "note",
    statisticsLinkSingular: "lien",
    statisticsLinks: "liens",
    folderDirection: "Sens des liens de dossier",
    towardRoot: "Vers la racine",
    towardNotes: "Vers les notes",
    graphDescription: "Graphe des notes reliées",
    projectLead: "Responsable du projet",
    contributor: "Contributeur",
    word: "mots",
    loading: "Ouverture de l’espace...",
    saving: "Enregistrement des fichiers Markdown...",
    saveError: "Impossible d’enregistrer les modifications.",
    updateAvailable: "Crossvia {version} est disponible.",
    updateInstructions: "Instructions de mise à jour",
    dismissUpdate: "Masquer la notification de mise à jour",
    createFolder: "Nouveau dossier",
    folderName: "Nom du dossier",
    renameFolder: "Renommer le dossier",
      renameNote: "Renommer la note",
    deleteFolder: "Supprimer le dossier vide",
    importMarkdown: "Importer un fichier Markdown",
    downloadMarkdown: "Télécharger le fichier Markdown",
    save: "Enregistrer",
    cancel: "Annuler",
    workspaceName: "Nom de l’espace",
    renameWorkspace: "Renommer l’espace",
    currency: "Devise",
    moveToFolder: "Déplacer vers",
    unfiled: "Racine",
    folderColor: "Couleur du dossier",
    resetFolderColor: "Utiliser la couleur automatique",
    noteColor: "Couleur de la note",
    deleteWorkspace: "Supprimer l’espace",
    confirmDeleteWorkspace: "Supprimer l’espace « {name} » et toutes ses notes ? Cette action est irréversible.",
    zoomIn: "Zoom avant",
    zoomOut: "Zoom arrière",
    resetGraph: "Réinitialiser la vue",
    refreshGraph: "Réorganiser le graphe",
    filterNotes: "Filtrer le graphe",
    filterPlaceholder: "Filtrer les pages ou dossiers...",
    playTimeline: "Démarrer le time-lapse visuel",
    pauseTimeline: "Mettre le time-lapse en pause",
    resetTimeline: "Réinitialiser le time-lapse",
    fullscreen: "Afficher le graphe en plein écran",
    exitFullscreen: "Quitter le plein écran",
    filters: "Filtres",
    resetFilters: "Réinitialiser les filtres",
    closeFilters: "Fermer les filtres",
    keywords: "Mots-clés",
    attachments: "Pièces jointes",
    collaborators: "Collaborateurs",
    orphans: "Orphelins",
    noGraphResults: "Aucune note ne correspond à ces filtres.",
    showAllNotes: "Afficher toutes les notes",
    groups: "Groupes",
    newGroup: "Nouveau groupe",
    removeGroup: "Supprimer le groupe",
    groupName: "Nom du groupe",
    groupQuery: "Recherche du groupe",
    filterGroup: "Filtrer par groupe",
    display: "Afficher",
    arrows: "Flèches",
    textFade: "Seuil de fondu du texte",
    nodeSize: "Taille des nœuds",
    linkThickness: "Épaisseur des liens",
    forces: "Forces",
    centralForce: "Force centrale",
    repulsionForce: "Force de répulsion",
    linkForce: "Force de liaison",
    linkDistance: "Distance des liens",
    projectIcon: "Icône du projet",
    workspaceIcon: "Icône de l’espace",
    chooseEmoji: "Choisir un emoji",
    resetEmoji: "Utiliser l’icône par défaut",
    switchProject: "Changer de projet",
    linkedPages: "Pages liées",
    attachNote: "Lier une page",
    noLinkedPages: "Aucune page liée pour le moment",
    linkedProjects: "Projets associés",
    openProject: "Ouvrir le projet",
  },
};

const graphPositions = [
  { x: 430, y: 280 },
  { x: 280, y: 180 },
  { x: 600, y: 180 },
  { x: 190, y: 350 },
  { x: 500, y: 430 },
  { x: 690, y: 350 },
];

function projectTotal(entries: Entry[], kind: Entry["kind"]) {
  return entries
    .filter((entry) => entry.kind === kind)
    .reduce(
      (total, entry) =>
        total + entry.amount * (entry.frequency === "monthly" ? 12 : 1),
      0,
    );
}

function defaultMemberDetails(index: number): MemberDetails {
  return {
    role: index === 0 ? "Project lead" : "Contributor",
    salaryAmount: 0,
    salaryFrequency: "annual",
    noteIds: [],
    color: noteColorOptions[index % noteColorOptions.length].value,
  };
}

function projectMemberDetails(project: Project, index: number): MemberDetails {
  return { ...defaultMemberDetails(index), ...(project.memberDetails?.[index] ?? {}) };
}

function normalizeProject(project: Project): Project {
  const members = Array.isArray(project.members) ? project.members : [];
  return {
    ...project,
    members,
    memberDetails: members.map((_, index) => {
      const details = project.memberDetails?.[index];
      return {
        ...defaultMemberDetails(index),
        ...details,
        noteIds: Array.isArray(details?.noteIds) ? details.noteIds : [],
      };
    }),
  };
}

function projectMemberSalaryTotal(project: Project) {
  return project.members.reduce((total, _member, index) => {
    const details = projectMemberDetails(project, index);
    return total + details.salaryAmount * (details.salaryFrequency === "monthly" ? 12 : 1);
  }, 0);
}

function projectNoteIds(project: Project) {
  return Array.from(new Set([...(project.noteIds ?? []), ...(project.sourceNoteId ? [project.sourceNoteId] : [])]));
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function taggedPeopleInContent(content: string, projects: Project[]): TaggedPerson[] {
  const names = Array.from(new Set(projects.flatMap((project) => project.members.filter(Boolean))))
    .sort((left, right) => right.length - left.length);
  if (!names.length) return [];
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_@])@(${names.map(escapeRegex).join("|")})(?=$|[^\\p{L}\\p{N}_])`, "giu");
  const mentionedNames = new Set(Array.from(content.matchAll(pattern), (match) => match[2].toLocaleLowerCase()));
  return projects.flatMap((project) => project.members.flatMap((name, memberIndex) =>
    mentionedNames.has(name.toLocaleLowerCase())
      ? [{ id: `team:${project.id}:${memberIndex}`, name, memberIndex, project, details: projectMemberDetails(project, memberIndex) }]
      : [],
  ));
}

function notePreviewMarkdown(content: string, notes: Note[], projects: Project[]) {
  const markdown = content.replace(/\[\[([^\]]+)\]\]/g, (_match, reference: string) => {
    const note = resolveNoteLink(reference, notes);
    const alias = reference.split("|")[1]?.trim();
    if (!note) return alias || reference.split("#")[0];
    return `[${alias || note.title}](https://crossvia.local/note/${encodeURIComponent(note.title)})`;
  });
  const taggedPeople = taggedPeopleInContent(content, projects);
  const names = Array.from(new Set(taggedPeople.map((person) => person.name)))
    .sort((left, right) => right.length - left.length);
  if (!names.length) return markdown;
  const pattern = new RegExp(`(^|[^\\p{L}\\p{N}_@])@(${names.map(escapeRegex).join("|")})(?=$|[^\\p{L}\\p{N}_])`, "giu");
  return markdown.replace(pattern, (match, prefix: string, name: string) => {
    const person = taggedPeople.find((candidate) => candidate.name.toLocaleLowerCase() === name.toLocaleLowerCase());
    if (!person) return match;
    const href = `https://crossvia.local/team/${encodeURIComponent(person.project.id)}/${person.memberIndex}`;
    return `${prefix}[@${name}](${href})`;
  });
}

function noteFinanceEntries(noteId: string, content: string): Entry[] {
  return content.split("\n").flatMap((line, index) => {
    const match = line.match(/^\s*\/(expense|depense|dépense|revenue|revenu)\s+(.+?)\s*\|\s*([^|]+?)(?:\s*\|\s*([^|]+?))?\s*$/i);
    if (!match) return [];
    const label = match[2].trim();
    const amountText = match[3].trim().replace(/\s/g, "");
    const normalizedAmount = amountText.includes(",") && amountText.includes(".")
      ? amountText.lastIndexOf(",") > amountText.lastIndexOf(".")
        ? amountText.replace(/\./g, "").replace(",", ".")
        : amountText.replace(/,/g, "")
      : amountText.replace(",", ".");
    const amount = Number(normalizedAmount);
    if (!label || !Number.isFinite(amount) || amount <= 0) return [];

    const frequencyText = (match[4] ?? "one-time").trim().toLocaleLowerCase();
    const frequency = ["monthly", "mensuel", "mensuelle"].includes(frequencyText)
      ? "monthly"
      : ["annual", "annuel", "annuelle", "yearly"].includes(frequencyText)
        ? "annual"
        : ["one-time", "one time", "once", "ponctuel", "ponctuelle", "unique"].includes(frequencyText)
          ? "one-time"
          : null;
    if (!frequency) return [];

    return [{
      id: `note-entry:${noteId}:${index}`,
      label,
      amount,
      kind: ["revenue", "revenu"].includes(match[1].toLocaleLowerCase()) ? "revenue" as const : "expense" as const,
      frequency,
      sourceNoteId: noteId,
    }];
  });
}

function syncProjectNoteFinance(project: Project, noteId: string, content: string): Project {
  return {
    ...project,
    entries: [
      ...project.entries.filter((entry) => entry.sourceNoteId !== noteId),
      ...noteFinanceEntries(noteId, content),
    ],
  };
}

function projectFolderPath(project: Project) {
  const slug = project.name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-") || "project";
  return `Projects/${slug}-${project.id.slice(-6)}`;
}

function isRootFolder(folder: string) {
  return folder === "Unfiled" || folder === "Sans dossier";
}

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  const payload = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(payload.error || `Request failed (${response.status})`);
  return payload as T;
}

function spaceApiUrl(url: string, spaceId: string) {
  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}space=${encodeURIComponent(spaceId)}`;
}

function spaceApiRequest<T>(url: string, spaceId: string, options?: RequestInit) {
  return apiRequest<T>(spaceApiUrl(url, spaceId), options);
}

function App() {
  const [workspace, setWorkspace] = useState<Workspace>(() => ({
    ...starter,
  }));
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [selectedSpaceId, setSelectedSpaceId] = useState("");
  const [spacesLoaded, setSpacesLoaded] = useState(false);
  const [spaceFormOpen, setSpaceFormOpen] = useState(false);
  const [spaceNameDraft, setSpaceNameDraft] = useState("");
  const [locale, setLocale] = useState<Locale>(starter.settings.locale);
  const [theme, setTheme] = useState<Theme>(starter.settings.theme);
  const [view, setView] = useState<View>(() => {
    try {
      const saved = window.localStorage.getItem("crossvia-view");
      return saved === "notes" || saved === "projects" || saved === "graph" || saved === "statistics" ? saved : "notes";
    } catch {
      return "notes";
    }
  });
  const [selectedNoteId, setSelectedNoteId] = useState("welcome");
  const [selectedProjectId, setSelectedProjectId] = useState(() => {
    try {
      return window.localStorage.getItem("crossvia-project") ?? "studio-launch";
    } catch {
      return "studio-launch";
    }
  });
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">(
    "saved",
  );
  const [dirtyNoteIds, setDirtyNoteIds] = useState<string[]>([]);
  const [retryToken, setRetryToken] = useState(0);
  const [installedVersion, setInstalledVersion] = useState<string | null>(null);
  const [availableVersion, setAvailableVersion] = useState<string | null>(null);
  const [dismissedUpdateVersion, setDismissedUpdateVersion] = useState(() => {
    try {
      return window.localStorage.getItem(dismissedUpdateStorageKey) ?? "";
    } catch {
      return "";
    }
  });
  const [query, setQuery] = useState("");
    const [editingNoteId, setEditingNoteId] = useState("");
    const [noteTitleDraft, setNoteTitleDraft] = useState("");
    const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [folderFormOpen, setFolderFormOpen] = useState(false);
  const [folderNameDraft, setFolderNameDraft] = useState("");
  const [folderParent, setFolderParent] = useState("");
  const [editingFolder, setEditingFolder] = useState("");
  const [folderRenameDraft, setFolderRenameDraft] = useState("");
  const [colorFolder, setColorFolder] = useState("Unfiled");
  const [editingWorkspaceName, setEditingWorkspaceName] = useState(false);
  const [openEmojiPickerFor, setOpenEmojiPickerFor] = useState<string | null>(null);
  const [workspaceNameDraft, setWorkspaceNameDraft] = useState(
    starter.workspaceName,
  );
  const [collapsedFolders, setCollapsedFolders] = useState<string[]>([]);
  const importInput = useRef<HTMLInputElement>(null);
  const markdownInput = useRef<HTMLTextAreaElement>(null);
  const [completion, setCompletion] = useState<CompletionState | null>(null);
  const [personDraft, setPersonDraft] = useState("");
  const [entryDraft, setEntryDraft] = useState({
    label: "",
    amount: "",
    kind: "expense" as Entry["kind"],
    frequency: "one-time" as NonNullable<Entry["frequency"]>,
  });
  const [taskDraft, setTaskDraft] = useState("");
  const [editingTaskId, setEditingTaskId] = useState("");
  const [taskEditDraft, setTaskEditDraft] = useState("");
  const [editingEntryId, setEditingEntryId] = useState("");
  const [entryEditDraft, setEntryEditDraft] = useState({
    label: "",
    amount: "",
    kind: "expense" as Entry["kind"],
    frequency: "one-time" as NonNullable<Entry["frequency"]>,
  });
  const [editingMemberIndex, setEditingMemberIndex] = useState<number | null>(null);
  const [memberEditDraft, setMemberEditDraft] = useState<MemberEditDraft>({
    name: "",
    role: "",
    salaryAmount: "",
    salaryFrequency: "annual",
    noteIds: [],
    color: "mint",
  });
  const t = {
    ...words[locale],
    saved: locale === "fr" ? "Fichiers enregistrés" : "Saved to Markdown files",
    graphHint:
      locale === "fr"
        ? "Glisser pour explorer, nœuds déplaçables"
        : "Drag to explore, nodes can be moved",
  };
  const selectedNote =
    workspace.notes.find((note) => note.id === selectedNoteId) ??
    workspace.notes[0];
  const selectedProject =
    workspace.projects.find((project) => project.id === selectedProjectId) ??
    workspace.projects[0];
  const noteTaggedPeople = selectedNote
    ? taggedPeopleInContent(selectedNote.content, workspace.projects)
    : [];
  const completionItems: CompletionItem[] = completion
    ? (completion.kind === "finance"
        ? [
            { id: "expense", label: t.financeExpense, detail: t.financeSyntax, value: `${locale === "fr" ? "/depense" : "/expense"} `, search: "expense depense dépense" },
            { id: "revenue", label: t.financeRevenue, detail: t.financeSyntax, value: `${locale === "fr" ? "/revenu" : "/revenue"} `, search: "revenue revenu" },
          ]
        : completion.kind === "person"
        ? Array.from(new Set(workspace.projects.flatMap((project) => project.members)))
            .map((name) => ({
              id: name,
              label: name,
              detail: workspace.projects.find((project) => project.members.includes(name))?.name ?? "",
              value: `@${name} `,
            }))
        : workspace.notes
            .filter((note) => note.id !== selectedNote?.id)
            .map((note) => ({
              id: note.id,
              label: note.title,
              detail: note.filePath ?? note.folder,
              value: `[[${note.filePath ?? note.title}]]`,
            })))
        .filter((item) => `${item.label} ${item.detail} ${(item as CompletionItem).search ?? ""}`.toLocaleLowerCase().includes(completion.query.toLocaleLowerCase()))
        .slice(0, 7)
    : [];
  const sidebarNotes = view === "projects" && selectedProject
    ? workspace.notes.filter((note) => projectNoteIds(selectedProject).includes(note.id))
    : workspace.notes;
  const filteredNotes = sidebarNotes.filter((note) =>
    `${note.title} ${note.folder} ${note.content}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const folders = Array.from(
    new Set([
      ...workspace.folders,
      ...workspace.notes.map((note) => note.folder),
    ].filter((folder) => folder && !isRootFolder(folder))),
  ).sort((left, right) => left.localeCompare(right));
  const folderPaths = Array.from(new Set(folders.flatMap((folder) => {
    const segments = folder.split("/");
    return segments.map((_segment, index) => segments.slice(0, index + 1).join("/"));
  }))).sort((left, right) => left.localeCompare(right));
  const sidebarFolders = view === "projects" && selectedProject
    ? Array.from(new Set(sidebarNotes.flatMap((note) => {
        if (isRootFolder(note.folder)) return [];
        const segments = note.folder.split("/");
        return segments.map((_segment, index) => segments.slice(0, index + 1).join("/"));
      }))).sort((left, right) => left.localeCompare(right))
    : folders;
  const rootNotes = filteredNotes.filter((note) => isRootFolder(note.folder));
  const formatMoney = (amount: number) =>
    new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
      style: "currency",
      currency: workspace.settings.currency,
    }).format(amount);
  const projectStatus = (status: string) => {
    if (locale !== "fr") return status;
    const frenchStatuses: Record<string, string> = {
      "In progress": "En cours",
      Planning: "Planification",
      Completed: "Terminé",
      "On hold": "En pause",
    };
    return frenchStatuses[status] ?? status;
  };
  const defaultFolderColors: Record<string, string> = {
    "Getting started": "#79818a",
    Operations: "#747d87",
    Personal: "#818790",
    Studio: "#6d7886",
  };
  const assignedFolderColor = (folder: string) => workspace.folderColors[folder];
  const nestedFolderColors = ["#667588", "#ad776a", "#a18b5c", "#718a9a", "#8c7c97"];
  const folderColor = (folder: string): string => {
    const assigned = assignedFolderColor(folder);
    if (assigned) return assigned;
    const separator = folder.lastIndexOf("/");
    if (separator < 0) return defaultFolderColors[folder] ?? "#79818a";
    const parentPath = folder.slice(0, separator);
    const parentColor = folderColor(parentPath);
    const siblingFolders = folders
      .filter((candidate) => candidate.slice(0, candidate.lastIndexOf("/")) === parentPath)
      .sort((left, right) => left.localeCompare(right));
    const siblingIndex = Math.max(0, siblingFolders.indexOf(folder));
    for (let offset = 0; offset < nestedFolderColors.length; offset += 1) {
      const color = nestedFolderColors[(siblingIndex + offset) % nestedFolderColors.length];
      if (color !== parentColor) return color;
    }
    return nestedFolderColors[siblingIndex % nestedFolderColors.length];
  };
  const noteUsesFolderColor = (note: Note) =>
    !isRootFolder(note.folder) || Boolean(assignedFolderColor(note.folder));
  const noteDisplayColor = (note: Note) =>
    noteUsesFolderColor(note)
      ? folderColor(note.folder)
      : noteColorHex(note.color);

  useEffect(() => {
    let cancelled = false;
    async function loadInstalledVersion() {
      try {
        const status = await apiRequest<{ currentVersion: string }>("/api/version");
        if (!cancelled) setInstalledVersion(status.currentVersion);
      } catch {
        // Version display is best-effort and must not interrupt workspace use.
      }
    }
    async function checkForUpdates() {
      try {
        const status = await apiRequest<UpdateStatus>("/api/update");
        if (cancelled || !status.enabled || !status.updateAvailable || !status.latestVersion) return;
        setAvailableVersion(status.latestVersion);
      } catch {
        // Update checks are best-effort and must not interrupt workspace use.
      }
    }
    void loadInstalledVersion();
    void checkForUpdates();
    const interval = window.setInterval(() => void checkForUpdates(), updateCheckIntervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadSpaces() {
      try {
        const availableSpaces = await apiRequest<Space[]>("/api/workspaces");
        if (cancelled) return;
        const savedSpaceId = window.localStorage.getItem("crossvia-space");
        const activeSpaceId = availableSpaces.some((space) => space.id === savedSpaceId)
          ? savedSpaceId!
          : availableSpaces.find((space) => space.id === "atelier")?.id
            ?? availableSpaces[0]?.id
            ?? "";
        setSpaces(availableSpaces);
        setSelectedSpaceId(activeSpaceId);
        setSpacesLoaded(true);
      } catch {
        if (!cancelled) setSaveState("error");
      }
    }
    void loadSpaces();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!spacesLoaded || !selectedSpaceId) return;
    let cancelled = false;
    setLoaded(false);
    async function loadWorkspace() {
      try {
        const data = await spaceApiRequest<Workspace>("/api/workspace", selectedSpaceId);
        if (cancelled) return;
        const hydrated = {
          ...starter,
          ...data,
          projects: (data.projects ?? []).map(normalizeProject),
          workspaceIcon: data.workspaceIcon ?? "",
          settings: { ...starter.settings, ...data.settings },
          folders: data.folders ?? [],
          folderColors: data.folderColors ?? {},
          graphPositions: data.graphPositions ?? {},
        };
        setWorkspace(hydrated);
        setLocale(hydrated.settings.locale);
        setTheme(hydrated.settings.theme);
        setWorkspaceNameDraft(hydrated.workspaceName);
        setColorFolder(hydrated.folders[0] ?? "Unfiled");
        setSelectedNoteId((currentId) =>
          hydrated.notes.some((note) => note.id === currentId)
            ? currentId
            : (hydrated.notes[0]?.id ?? ""),
        );
      } catch {
        if (!cancelled) setSaveState("error");
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }
    void loadWorkspace();
    return () => {
      cancelled = true;
    };
  }, [spacesLoaded, selectedSpaceId]);

  useEffect(() => {
    if (!selectedSpaceId) return;
    window.localStorage.setItem("crossvia-space", selectedSpaceId);
  }, [selectedSpaceId]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    window.localStorage.setItem("crossvia-view", view);
  }, [view]);

  useEffect(() => {
    window.localStorage.setItem("crossvia-project", selectedProjectId);
  }, [selectedProjectId]);

  useEffect(() => {
    if (!loaded) return;
    const timer = window.setTimeout(async () => {
      setSaveState("saving");
      try {
        await spaceApiRequest("/api/workspace", selectedSpaceId, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workspaceName: workspace.workspaceName,
            workspaceIcon: workspace.workspaceIcon,
            projects: workspace.projects,
            folderColors: workspace.folderColors,
            graphPositions: workspace.graphPositions,
            settings: { ...workspace.settings, locale, theme },
          }),
        });
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    loaded,
    workspace.workspaceName,
    workspace.workspaceIcon,
    workspace.projects,
    workspace.folderColors,
    workspace.graphPositions,
    workspace.settings,
    locale,
    theme,
    retryToken,
    selectedSpaceId,
  ]);

  useEffect(() => {
    if (!loaded || !dirtyNoteIds.length) return;
    const timer = window.setTimeout(async () => {
      setSaveState("saving");
      const notesToSave = workspace.notes.filter((note) =>
        dirtyNoteIds.includes(note.id),
      );
      try {
        const savedNotes = await Promise.all(
          notesToSave.map((note) =>
            spaceApiRequest<Note>(`/api/notes/${encodeURIComponent(note.id)}`, selectedSpaceId, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(note),
            }),
          ),
        );
        setWorkspace((current) => ({
          ...current,
          notes: current.notes.map(
            (note) => savedNotes.find((saved) => saved.id === note.id) ?? note,
          ),
        }));
        setDirtyNoteIds((current) =>
          current.filter((id) => !savedNotes.some((saved) => saved.id === id)),
        );
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [loaded, dirtyNoteIds, workspace.notes, selectedSpaceId]);

  useEffect(() => {
    if (!loaded || !dirtyNoteIds.length) return;
    const savePendingNotes = () => {
      workspace.notes
        .filter((note) => dirtyNoteIds.includes(note.id))
        .forEach((note) => {
          void fetch(spaceApiUrl(`/api/notes/${encodeURIComponent(note.id)}`, selectedSpaceId), {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(note),
            keepalive: true,
          });
        });
    };
    window.addEventListener("pagehide", savePendingNotes);
    return () => window.removeEventListener("pagehide", savePendingNotes);
  }, [loaded, dirtyNoteIds, workspace.notes, selectedSpaceId]);

  async function createNote(
    folderOrEvent?: string | MouseEvent<HTMLButtonElement>,
    projectId?: string,
  ) {
    const folder =
      typeof folderOrEvent === "string" ? folderOrEvent : "Unfiled";
    try {
      const note = await spaceApiRequest<Note>("/api/notes", selectedSpaceId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: t.untitled,
          folder,
          color: "mint",
          content: "",
        }),
      });
      setWorkspace((current) => ({
        ...current,
        notes: [note, ...current.notes],
        folders: Array.from(new Set([
          ...current.folders,
          ...(projectId ? ["Projects"] : []),
          note.folder,
        ])),
        projects: projectId
          ? current.projects.map((project) => project.id === projectId
            ? { ...project, noteIds: Array.from(new Set([...projectNoteIds(project), note.id])) }
            : project)
          : current.projects,
      }));
      setSelectedNoteId(note.id);
      setView("notes");
      setMobileOpen(false);
      setSaveState("saved");
    } catch {
      setSaveState("error");
    }
  }

  function createProjectNote() {
    if (!selectedProject) return;
    void createNote(projectFolderPath(selectedProject), selectedProject.id);
  }

  async function createSpace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = spaceNameDraft.trim();
    if (!name) return;
    try {
      const created = await apiRequest<Space>("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      setSpaces((current) => [...current, created]);
      setSpaceNameDraft("");
      setSpaceFormOpen(false);
      setSelectedSpaceId(created.id);
    } catch {
      setSaveState("error");
    }
  }

  async function deleteCurrentWorkspace() {
    const currentSpace = spaces.find((space) => space.id === selectedSpaceId);
    if (!currentSpace || currentSpace.id === "camping" || spaces.length < 2) return;
    if (!window.confirm(t.confirmDeleteWorkspace.replace("{name}", currentSpace.name))) return;
    try {
      const remainingSpaces = await apiRequest<Space[]>(
        `/api/workspaces/${encodeURIComponent(currentSpace.id)}`,
        { method: "DELETE" },
      );
      setSpaces(remainingSpaces);
      setSelectedSpaceId(remainingSpaces[0]?.id ?? "");
      setSpaceFormOpen(false);
      setMobileOpen(false);
    } catch {
      setSaveState("error");
    }
  }

  async function addFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!folderNameDraft.trim()) return;
    try {
      const next = await spaceApiRequest<Workspace>("/api/folders", selectedSpaceId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: folderNameDraft.trim(),
          parent: folderParent,
        }),
      });
      setWorkspace((current) => ({ ...current, folders: next.folders }));
      setFolderNameDraft("");
      setFolderParent("");
      setFolderFormOpen(false);
    } catch {
      setSaveState("error");
    }
  }

  async function renameFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingFolder || !folderRenameDraft.trim()) return;
    try {
      const parent = editingFolder.includes("/")
        ? editingFolder.slice(0, editingFolder.lastIndexOf("/"))
        : "";
      const target = [parent, folderRenameDraft.trim()]
        .filter(Boolean)
        .join("/");
      const next = await spaceApiRequest<Workspace>("/api/folders", selectedSpaceId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: editingFolder, to: target }),
      });
      const movedColors = Object.entries(workspace.folderColors)
        .filter(([folder]) => folder === editingFolder || folder.startsWith(`${editingFolder}/`))
        .map(([folder, color]) => [`${target}${folder.slice(editingFolder.length)}`, color] as const);
      const folderColors = Object.fromEntries(Object.entries(workspace.folderColors)
        .filter(([folder]) => folder !== editingFolder && !folder.startsWith(`${editingFolder}/`)));
      movedColors.forEach(([folder, color]) => { folderColors[folder] = color; });
      setWorkspace({ ...next, folderColors });
      setEditingFolder("");
      setFolderRenameDraft("");
    } catch {
      setSaveState("error");
    }
  }

  function saveWorkspaceName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = workspaceNameDraft.trim();
    if (!name) return;
    setWorkspace((current) => ({ ...current, workspaceName: name }));
    setSpaces((current) => current.map((space) => space.id === selectedSpaceId ? { ...space, name } : space));
    setEditingWorkspaceName(false);
  }

  function assignFolderColor(color: string) {
    if (!colorFolder) return;
    setWorkspace((current) => ({
      ...current,
      folderColors: { ...current.folderColors, [colorFolder]: color },
    }));
  }

  function resetFolderColor() {
    if (!colorFolder) return;
    setWorkspace((current) => {
      const folderColors = { ...current.folderColors };
      delete folderColors[colorFolder];
      return { ...current, folderColors };
    });
  }

  async function deleteFolder(folder: string) {
    try {
      const next = await spaceApiRequest<Workspace>(
        `/api/folders?path=${encodeURIComponent(folder)}`,
        selectedSpaceId,
        { method: "DELETE" },
      );
      const folderColors = Object.fromEntries(Object.entries(workspace.folderColors)
        .filter(([path]) => path !== folder && !path.startsWith(`${folder}/`)));
      setWorkspace({ ...next, folderColors });
    } catch {
      setSaveState("error");
    }
  }

  async function importMarkdown(file: File) {
    const title = file.name.replace(/\.md$/i, "") || t.untitled;
    try {
      const note = await spaceApiRequest<Note>("/api/notes", selectedSpaceId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          folder: "Unfiled",
          content: await file.text(),
          color: "mint",
        }),
      });
      setWorkspace((current) => ({
        ...current,
        notes: [note, ...current.notes],
      }));
      setSelectedNoteId(note.id);
      setView("notes");
    } catch {
      setSaveState("error");
    }
  }

  function downloadNote() {
    if (selectedNote)
      window.location.assign(
        spaceApiUrl(`/api/notes/${encodeURIComponent(selectedNote.id)}/export`, selectedSpaceId),
      );
  }

  function updateNote(patch: Partial<Note>) {
    if (!selectedNote) return;
    updateNoteById(selectedNote.id, patch);
  }

  function updateCompletion(value: string, cursor: number) {
    const beforeCursor = value.slice(0, cursor);
    const personMatch = beforeCursor.match(/(?:^|\s)@([^\n]*)$/);
    const noteMatch = beforeCursor.match(/\[\[([^\]\n]*)$/);
    const financeMatch = beforeCursor.match(/(?:^|\n)[ \t]*\/([^\n]*)$/);
    const personIndex = personMatch ? beforeCursor.lastIndexOf("@") : -1;
    const noteIndex = noteMatch ? beforeCursor.lastIndexOf("[[") : -1;
    const financeIndex = financeMatch ? beforeCursor.lastIndexOf("/") : -1;
    if (financeIndex > personIndex && financeIndex > noteIndex && financeMatch) {
      setCompletion({
        kind: "finance",
        query: financeMatch[1],
        start: financeIndex,
        selectedIndex: 0,
      });
    } else if (personIndex > noteIndex && personMatch) {
      setCompletion({
        kind: "person",
        query: personMatch[1],
        start: personIndex,
        selectedIndex: 0,
      });
    } else if (noteMatch) {
      setCompletion({
        kind: "note",
        query: noteMatch[1],
        start: noteIndex,
        selectedIndex: 0,
      });
    } else {
      setCompletion(null);
    }
  }

  function insertCompletion(item: CompletionItem) {
    const input = markdownInput.current;
    if (!input || !completion || !selectedNote) return;
    const content = selectedNote.content;
    const caret = input.selectionStart;
    const nextContent = `${content.slice(0, completion.start)}${item.value}${content.slice(caret)}`;
    const nextCaret = completion.start + item.value.length;
    updateNote({ content: nextContent });
    setCompletion(null);
    requestAnimationFrame(() => {
      input.focus();
      input.setSelectionRange(nextCaret, nextCaret);
    });
  }

  function updateNoteById(noteId: string, patch: Partial<Note>) {
    setDirtyNoteIds((current) =>
      current.includes(noteId)
        ? current
        : [...current, noteId],
    );
    setWorkspace((current) => {
      const notes = current.notes.map((note) =>
        note.id === noteId
          ? { ...note, ...patch, updated: t.today }
          : note,
      );
      const updatedNote = notes.find((note) => note.id === noteId);
      return {
        ...current,
        notes,
        ...(patch.content !== undefined && updatedNote
          ? { projects: current.projects.map((project) => projectNoteIds(project).includes(noteId)
              ? syncProjectNoteFinance(project, noteId, updatedNote.content)
              : project) }
          : {}),
      };
    });
  }

  function saveSidebarNoteTitle(event: FormEvent<HTMLFormElement>, note: Note) {
    event.preventDefault();
    const title = noteTitleDraft.trim();
    if (!title) return;
    if (title !== note.title) updateNoteById(note.id, { title });
    setEditingNoteId("");
    setNoteTitleDraft("");
  }

  function moveNoteToFolder(noteId: string, folder: string) {
    const note = workspace.notes.find((item) => item.id === noteId);
    if (!note || note.folder === folder) return;
    updateNoteById(noteId, { folder });
  }

  function handleNoteDrop(event: DragEvent<HTMLElement>, folder: string) {
    event.preventDefault();
    event.stopPropagation();
    moveNoteToFolder(event.dataTransfer.getData("text/plain"), folder);
    setDragOverFolder(null);
  }

  function renderNoteRow(note: Note) {
    const active = selectedNote?.id === note.id && view === "notes";
    const editing = editingNoteId === note.id;
    return (
      <div
        key={note.id}
        className={`note-row ${active ? "note-row-active" : ""} ${dragOverFolder === note.folder ? "note-row-drop-target" : ""}`}
        draggable={!editing}
        onDragStart={(event) => {
          event.dataTransfer.setData("text/plain", note.id);
          event.dataTransfer.effectAllowed = "move";
        }}
        onDragEnd={() => setDragOverFolder(null)}
      >
        {editing ? (
          <form
            className="note-row-rename-form"
            onSubmit={(event) => saveSidebarNoteTitle(event, note)}
            onClick={(event) => event.stopPropagation()}
          >
            <input
              autoFocus
              value={noteTitleDraft}
              onChange={(event) => setNoteTitleDraft(event.target.value)}
              aria-label={t.renameNote}
              onKeyDown={(event) => {
                if (event.key === "Escape") setEditingNoteId("");
              }}
            />
            <span>.md</span>
            <button type="submit" className="icon-button mini-icon" title={t.save} aria-label={t.save}><Check size={13} /></button>
            <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingNoteId("")}><X size={13} /></button>
          </form>
        ) : (
          <>
            <button
              type="button"
              className="note-row-open"
              onClick={() => {
                setSelectedNoteId(note.id);
                setView("notes");
                setMobileOpen(false);
              }}
            >
              <FileText size={13} className="markdown-file-icon" style={{ color: noteDisplayColor(note) }} />
              <span className="note-row-title">{note.title}.md</span>
            </button>
            <button
              type="button"
              className="icon-button mini-icon note-row-rename"
              title={`${t.renameNote}: ${note.title}`}
              aria-label={`${t.renameNote}: ${note.title}`}
              onClick={() => {
                setEditingNoteId(note.id);
                setNoteTitleDraft(note.title);
              }}
            >
              <Pencil size={12} />
            </button>
          </>
        )}
      </div>
    );
  }

  function openLinkedNote(title: string) {
    const match = resolveNoteLink(title, workspace.notes);
    if (match) {
      setSelectedNoteId(match.id);
      setView("notes");
    }
  }

  function createProject() {
    const id = `project-${Date.now()}`;
    const project: Project = {
      id,
      name: locale === "fr" ? "Nouveau projet" : "New project",
      description: "",
      status: locale === "fr" ? "Planification" : "Planning",
      members: [],
      memberDetails: [],
      entries: [],
      tasks: [],
    };
    setWorkspace((current) => ({
      ...current,
      projects: [project, ...current.projects],
    }));
    setSelectedProjectId(id);
    setView("projects");
    setMobileOpen(false);
  }

  function deleteProject() {
    if (!selectedProject || !window.confirm(t.confirmDeleteProject)) return;
    const remaining = workspace.projects.filter((project) => project.id !== selectedProject.id);
    setWorkspace((current) => ({ ...current, projects: remaining }));
    setSelectedProjectId(remaining[0]?.id ?? "");
    setEditingTaskId("");
    setEditingEntryId("");
    setEditingMemberIndex(null);
  }

  function createProjectFromNote() {
    if (!selectedNote) return;
    const existing = workspace.projects.find(
      (project) => projectNoteIds(project).includes(selectedNote.id),
    );
    if (existing) {
      setSelectedProjectId(existing.id);
      setView("projects");
      return;
    }
    const tasks = Array.from(
      selectedNote.content.matchAll(/^\s*[-*]\s+\[([ x])\]\s+(.+)$/gim),
      (match, index) => ({
        id: `task-${Date.now()}-${index}`,
        text: match[2].trim(),
        done: match[1].toLowerCase() === "x",
      }),
    );
    const summary = selectedNote.content
      .split("\n")
      .find((line) => line.trim() && !line.trim().startsWith("#"));
    const project: Project = {
      id: `project-${Date.now()}`,
      name: selectedNote.title || t.untitled,
      description:
        summary
          ?.replace(/\[\[([^\]]+)\]\]/g, "$1")
          .replace(/[*_`]/g, "")
          .slice(0, 180) ?? "",
      status: locale === "fr" ? "Planification" : "Planning",
      members: [],
      memberDetails: [],
      entries: noteFinanceEntries(selectedNote.id, selectedNote.content),
      tasks,
      noteIds: [selectedNote.id],
      sourceNoteId: selectedNote.id,
    };
    setWorkspace((current) => ({
      ...current,
      projects: [project, ...current.projects],
    }));
    setSelectedProjectId(project.id);
    setView("projects");
  }

  function addPerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = personDraft.trim();
    if (!name || !selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? {
              ...project,
              members: [...project.members, name],
              memberDetails: [...(project.memberDetails ?? []), defaultMemberDetails(project.members.length)],
            }
          : project,
      ),
    }));
    setPersonDraft("");
  }

  function addEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject || !entryDraft.label.trim()) return;
    const amount = Number(entryDraft.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    const entry: Entry = {
      id: `entry-${Date.now()}`,
      label: entryDraft.label.trim(),
      amount,
      kind: entryDraft.kind,
      frequency: entryDraft.frequency,
    };
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? { ...project, entries: [entry, ...project.entries] }
          : project,
      ),
    }));
    setEntryDraft({
      label: "",
      amount: "",
      kind: "expense",
      frequency: "one-time",
    });
  }

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject || !taskDraft.trim()) return;
    const task: Task = {
      id: `task-${Date.now()}`,
      text: taskDraft.trim(),
      done: false,
    };
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? { ...project, tasks: [...(project.tasks ?? []), task] }
          : project,
      ),
    }));
    setTaskDraft("");
  }

  function toggleTask(taskId: string) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? {
              ...project,
              tasks: (project.tasks ?? []).map((task) =>
                task.id === taskId ? { ...task, done: !task.done } : task,
              ),
            }
          : project,
      ),
    }));
  }

  function saveTaskEdit() {
    if (!selectedProject || !editingTaskId || !taskEditDraft.trim()) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? { ...project, tasks: (project.tasks ?? []).map((task) => task.id === editingTaskId ? { ...task, text: taskEditDraft.trim() } : task) }
        : project),
    }));
    setEditingTaskId("");
    setTaskEditDraft("");
  }

  function removeTask(taskId: string) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? { ...project, tasks: (project.tasks ?? []).filter((task) => task.id !== taskId) }
        : project),
    }));
    if (editingTaskId === taskId) setEditingTaskId("");
  }

  function beginEntryEdit(entry: Entry) {
    setEditingEntryId(entry.id);
    setEntryEditDraft({
      label: entry.label,
      amount: String(entry.amount),
      kind: entry.kind,
      frequency: entry.frequency ?? "one-time",
    });
  }

  function saveEntryEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject || !editingEntryId || !entryEditDraft.label.trim()) return;
    const amount = Number(entryEditDraft.amount);
    if (!Number.isFinite(amount) || amount <= 0) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? { ...project, entries: project.entries.map((entry) => entry.id === editingEntryId ? { ...entry, ...entryEditDraft, label: entryEditDraft.label.trim(), amount } : entry) }
        : project),
    }));
    setEditingEntryId("");
  }

  function removeEntry(entryId: string) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? { ...project, entries: project.entries.filter((entry) => entry.id !== entryId) }
        : project),
    }));
    if (editingEntryId === entryId) setEditingEntryId("");
  }

  function saveMemberEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject || editingMemberIndex === null || !memberEditDraft.name.trim()) return;
    const salaryAmount = memberEditDraft.salaryAmount.trim() ? Number(memberEditDraft.salaryAmount) : 0;
    if (!Number.isFinite(salaryAmount) || salaryAmount < 0) return;
    const details: MemberDetails = {
      role: memberEditDraft.role.trim() || defaultMemberDetails(editingMemberIndex).role,
      salaryAmount,
      salaryFrequency: memberEditDraft.salaryFrequency,
      noteIds: memberEditDraft.noteIds,
      color: memberEditDraft.color,
    };
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? {
            ...project,
            members: project.members.map((member, index) => index === editingMemberIndex ? memberEditDraft.name.trim() : member),
            memberDetails: project.members.map((_member, index) => index === editingMemberIndex ? details : projectMemberDetails(project, index)),
          }
        : project),
    }));
    setEditingMemberIndex(null);
    setMemberEditDraft({ name: "", role: "", salaryAmount: "", salaryFrequency: "annual", noteIds: [], color: "mint" });
  }

  function removeMember(memberIndex: number) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? {
            ...project,
            members: project.members.filter((_member, index) => index !== memberIndex),
            memberDetails: project.members.filter((_member, index) => index !== memberIndex).map((_member, index) => {
              const originalIndex = index < memberIndex ? index : index + 1;
              return projectMemberDetails(project, originalIndex);
            }),
          }
        : project),
    }));
    if (editingMemberIndex === memberIndex) setEditingMemberIndex(null);
  }

  function attachNoteToProject(noteId: string) {
    if (!selectedProject || !noteId) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) =>
        project.id === selectedProject.id
          ? syncProjectNoteFinance(
              { ...project, noteIds: Array.from(new Set([...projectNoteIds(project), noteId])) },
              noteId,
              current.notes.find((note) => note.id === noteId)?.content ?? "",
            )
          : project,
      ),
    }));
  }

  function unlinkNoteFromProject(noteId: string) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? syncProjectNoteFinance(
            { ...project, noteIds: projectNoteIds(project).filter((id) => id !== noteId), sourceNoteId: project.sourceNoteId === noteId ? undefined : project.sourceNoteId },
            noteId,
            "",
          )
        : project),
    }));
  }

  async function removeNote(noteId: string) {
    try {
      await spaceApiRequest(`/api/notes/${encodeURIComponent(noteId)}`, selectedSpaceId, {
        method: "DELETE",
      });
    } catch {
      setSaveState("error");
      return;
    }
    const remaining = workspace.notes.filter((note) => note.id !== noteId);
    setWorkspace((current) => ({
      ...current,
      notes: remaining,
      projects: current.projects.map((project) => syncProjectNoteFinance({
          ...project,
          noteIds: projectNoteIds(project).filter((id) => id !== noteId),
          sourceNoteId: project.sourceNoteId === noteId ? undefined : project.sourceNoteId,
        }, noteId, "")),
      graphPositions: Object.fromEntries(Object.entries(current.graphPositions).filter(([id]) => id !== noteId)),
    }));
    setSelectedNoteId(remaining[0]?.id ?? "");
  }

  const noteLinks = selectedNote
    ? Array.from(
        selectedNote.content.matchAll(/\[\[([^\]]+)\]\]/g),
        (match) => match[1],
      )
        .map((title) => resolveNoteLink(title, workspace.notes))
        .filter((note): note is Note => Boolean(note))
    : [];
  const linkedProjects = selectedNote
    ? workspace.projects.filter((project) => projectNoteIds(project).includes(selectedNote.id))
    : [];
  const statisticsLinks = new Map<string, { source: Note; target: Note }>();
  workspace.notes.forEach((source) => {
    Array.from(source.content.matchAll(/\[\[([^\]]+)\]\]/g), (match) => match[1]).forEach((reference) => {
      const target = resolveNoteLink(reference, workspace.notes);
      if (!target || target.id === source.id) return;
      statisticsLinks.set([source.id, target.id].sort().join("::"), { source, target });
    });
  });
  const noteConnectionCounts = new Map(workspace.notes.map((note) => [note.id, 0]));
  statisticsLinks.forEach(({ source, target }) => {
    noteConnectionCounts.set(source.id, (noteConnectionCounts.get(source.id) ?? 0) + 1);
    noteConnectionCounts.set(target.id, (noteConnectionCounts.get(target.id) ?? 0) + 1);
  });
  const connectedNoteCount = Array.from(noteConnectionCounts.values()).filter((count) => count > 0).length;
  const mostConnectedNotes = workspace.notes
    .map((note) => ({ note, connections: noteConnectionCounts.get(note.id) ?? 0 }))
    .filter((entry) => entry.connections > 0)
    .sort((left, right) => right.connections - left.connections || left.note.title.localeCompare(right.note.title))
    .slice(0, 5);
  const rootNoteCount = workspace.notes.filter((note) => isRootFolder(note.folder)).length;
  const folderStatistics = folderPaths.map((folderPath) => ({
    folderPath,
    depth: folderPath.split("/").length,
    noteCount: workspace.notes.filter((note) => note.folder === folderPath || note.folder.startsWith(`${folderPath}/`)).length,
  }));
  const noteGraphNodes = workspace.notes.map((note, index) => {
    const mentionLinks = taggedPeopleInContent(note.content, workspace.projects)
      .map((person) => `[[${person.id}]]`)
      .join("\n");
    return {
      ...note,
      content: [note.content, mentionLinks].filter(Boolean).join("\n"),
      color: noteDisplayColor(note),
      positionSaved: Boolean(workspace.graphPositions[note.id]),
      ...(workspace.graphPositions[note.id] ??
        graphPositions[index] ?? {
          x: 430 + Math.cos(index * 2.4) * 230,
          y: 300 + Math.sin(index * 2.4) * 190,
        }),
    };
  });
  const teamGraphNodes = workspace.projects.flatMap((project, projectIndex) =>
    project.members.map((member, index) => {
      const id = `team:${project.id}:${index}`;
      const details = projectMemberDetails(project, index);
      const content = details.noteIds
        .map((noteId) => workspace.notes.find((note) => note.id === noteId))
        .filter((note): note is Note => Boolean(note))
        .map((note) => `[[${note.filePath ?? note.title}]]`)
        .join("\n");
      const fallbackIndex = workspace.notes.length + projectIndex * 5 + index;
      return {
        id,
        title: member,
        folder: `${t.team} · ${project.name}`,
        content,
        color: noteColorHex(details.color),
        kind: "team" as const,
        projectId: project.id,
        positionSaved: Boolean(workspace.graphPositions[id]),
        ...(workspace.graphPositions[id] ?? graphPositions[fallbackIndex] ?? {
          x: 430 + Math.cos(fallbackIndex * 2.4) * 230,
          y: 300 + Math.sin(fallbackIndex * 2.4) * 190,
        }),
      };
    }),
  );
  const teamNodeCount = workspace.projects.reduce((total, project) => total + project.members.length, 0);
  const folderGraphNodes = folderPaths.map((folderPath, index) => {
    const id = `folder:${folderPath}`;
    const separator = folderPath.lastIndexOf("/");
    const parentPath = separator < 0 ? "" : folderPath.slice(0, separator);
    const fallbackIndex = workspace.notes.length + teamNodeCount + index;
    return {
      id,
      title: folderPath.slice(separator + 1),
      folder: parentPath,
      folderPath,
      content: "",
      color: folderColor(folderPath),
      kind: "folder" as const,
      positionSaved: Boolean(workspace.graphPositions[id]),
      ...(workspace.graphPositions[id] ?? graphPositions[fallbackIndex] ?? {
        x: 430 + Math.cos(fallbackIndex * 2.4) * 230,
        y: 300 + Math.sin(fallbackIndex * 2.4) * 190,
      }),
    };
  });
  const graphNodes = [...noteGraphNodes, ...teamGraphNodes, ...folderGraphNodes];

    function dismissUpdateNotice() {
      if (!availableVersion) return;
      setDismissedUpdateVersion(availableVersion);
      try {
        window.localStorage.setItem(dismissedUpdateStorageKey, availableVersion);
      } catch {
        // The notice remains dismissible even when browser storage is unavailable.
      }
    }

  return (
    <div className={`app-shell ${theme === "dark" ? "theme-dark" : ""}`}>
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className="brand-name">crossvia</span>
          <button
            className="icon-button sidebar-close"
            aria-label={t.hideMenu}
            onClick={() => setMobileOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className="workspace-switcher">
          <div className="emoji-picker-anchor workspace-emoji-anchor">
            <button
              type="button"
              className="workspace-avatar"
              title={t.workspaceIcon}
              aria-label={t.workspaceIcon}
              onClick={() => setOpenEmojiPickerFor((current) => current === "workspace" ? null : "workspace")}
            >
              {workspace.workspaceIcon || "A"}
            </button>
            {openEmojiPickerFor === "workspace" && (
              <div className="emoji-picker" role="group" aria-label={t.chooseEmoji}>
                {emojiOptions.map((emoji) => (
                  <button
                    type="button"
                    key={emoji}
                    title={`${t.chooseEmoji}: ${emoji}`}
                    aria-label={`${t.chooseEmoji}: ${emoji}`}
                    onClick={() => {
                      setWorkspace((current) => ({ ...current, workspaceIcon: emoji }));
                      setOpenEmojiPickerFor(null);
                    }}
                  >{emoji}</button>
                ))}
                <button
                  type="button"
                  className="emoji-reset"
                  onClick={() => {
                    setWorkspace((current) => ({ ...current, workspaceIcon: "" }));
                    setOpenEmojiPickerFor(null);
                  }}
                ><RotateCcw size={14} />{t.resetEmoji}</button>
              </div>
            )}
          </div>
          {editingWorkspaceName ? (
            <form className="workspace-name-form" onSubmit={saveWorkspaceName}>
              <input
                autoFocus
                value={workspaceNameDraft}
                onChange={(event) => setWorkspaceNameDraft(event.target.value)}
                aria-label={t.workspaceName}
              />
              <button
                className="icon-button mini-icon"
                type="submit"
                title={t.save}
              >
                <Check size={14} />
              </button>
              <button
                className="icon-button mini-icon"
                type="button"
                title={t.cancel}
                onClick={() => {
                  setWorkspaceNameDraft(workspace.workspaceName);
                  setEditingWorkspaceName(false);
                }}
              >
                <X size={14} />
              </button>
            </form>
          ) : (
            <div className="workspace-meta">
              <select
                className="workspace-select"
                value={selectedSpaceId}
                aria-label={t.workspace}
                disabled={!loaded || dirtyNoteIds.length > 0}
                onChange={(event) => setSelectedSpaceId(event.target.value)}
              >
                {spaces.map((space) => (
                  <option key={space.id} value={space.id}>
                    {space.icon ? `${space.icon} ${space.name}` : space.name}
                  </option>
                ))}
              </select>
              <span>{t.workspace}</span>
            </div>
          )}
          <button
            className="icon-button mini-icon workspace-add"
            title={t.newSpace}
            aria-label={t.newSpace}
            onClick={() => setSpaceFormOpen((open) => !open)}
          >
            <Plus size={14} />
          </button>
          <button
            className="icon-button mini-icon workspace-rename"
            title={t.renameWorkspace}
            aria-label={t.renameWorkspace}
            onClick={() => {
              setWorkspaceNameDraft(workspace.workspaceName);
              setEditingWorkspaceName(true);
            }}
          >
            <Pencil size={13} />
          </button>
          {selectedSpaceId !== "camping" && spaces.length > 1 && (
            <button
              className="icon-button mini-icon workspace-delete"
              type="button"
              title={t.deleteWorkspace}
              aria-label={`${t.deleteWorkspace}: ${spaces.find((space) => space.id === selectedSpaceId)?.name ?? ""}`}
              disabled={!loaded || dirtyNoteIds.length > 0}
              onClick={() => void deleteCurrentWorkspace()}
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
        {spaceFormOpen && (
          <form className="space-create-form" onSubmit={createSpace}>
            <input
              autoFocus
              value={spaceNameDraft}
              onChange={(event) => setSpaceNameDraft(event.target.value)}
              placeholder={t.spaceName}
              aria-label={t.spaceName}
            />
            <button className="icon-button mini-icon" type="submit" title={t.createSpace}>
              <Check size={14} />
            </button>
            <button
              className="icon-button mini-icon"
              type="button"
              title={t.cancel}
              onClick={() => setSpaceFormOpen(false)}
            >
              <X size={14} />
            </button>
          </form>
        )}
        <nav className="main-nav" aria-label={t.mainNavigation}>
          <button
            className={`nav-item ${view === "notes" ? "nav-active" : ""}`}
            onClick={() => {
              setView("notes");
              setMobileOpen(false);
            }}
          >
            <FilePlus2 size={17} />
            <span>{t.notes}</span>
            <span className="nav-count">{workspace.notes.length}</span>
          </button>
          <button
            className={`nav-item ${view === "projects" ? "nav-active" : ""}`}
            onClick={() => {
              setView("projects");
              setMobileOpen(false);
            }}
          >
            <FolderKanban size={17} />
            <span>{t.projects}</span>
            <span className="nav-count">{workspace.projects.length}</span>
          </button>
          <button
            className={`nav-item ${view === "graph" ? "nav-active" : ""}`}
            onClick={() => {
              setView("graph");
              setMobileOpen(false);
            }}
          >
            <Network size={17} />
            <span>{t.graph}</span>
          </button>
          <button
            className={`nav-item ${view === "statistics" ? "nav-active" : ""}`}
            onClick={() => {
              setView("statistics");
              setMobileOpen(false);
            }}
          >
            <BarChart3 size={17} />
            <span>{t.statistics}</span>
          </button>
        </nav>
        <div className="sidebar-divider" />
        <div className="sidebar-section-heading">
          <div className="tree-heading-label">
            <span>{view === "projects" && selectedProject ? t.projectPages : t.yourNotes}</span>
            <span className="tree-count">{sidebarNotes.length}</span>
          </div>
          <div className="tree-actions">
            {view !== "projects" && (
              <>
                <button
                  className="icon-button mini-icon"
                  title={t.importMarkdown}
                  aria-label={t.importMarkdown}
                  onClick={() => importInput.current?.click()}
                >
                  <Upload size={14} />
                </button>
                <button
                  className="icon-button mini-icon"
                  title={t.createFolder}
                  aria-label={t.createFolder}
                  onClick={() => {
                    setFolderParent("");
                    setFolderFormOpen((open) => !open);
                  }}
                >
                  <FolderPlus size={14} />
                </button>
              </>
            )}
            <button
              className="icon-button mini-icon"
              title={view === "projects" && selectedProject ? t.newProjectNote : t.newNote}
              aria-label={view === "projects" && selectedProject ? t.newProjectNote : t.newNote}
              onClick={() => view === "projects" && selectedProject ? createProjectNote() : void createNote()}
            >
              <Plus size={15} />
            </button>
          </div>
        </div>
        <input
          ref={importInput}
          className="hidden-file-input"
          type="file"
          accept=".md,text/markdown"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void importMarkdown(file);
            event.currentTarget.value = "";
          }}
        />
        {folderFormOpen && !folderParent && (
          <form className="folder-inline-form" onSubmit={addFolder}>
            <input
              autoFocus
              value={folderNameDraft}
              onChange={(event) => setFolderNameDraft(event.target.value)}
              placeholder={t.folderName}
              aria-label={t.folderName}
            />
            <button
              className="icon-button mini-icon"
              type="submit"
              title={t.save}
            >
              <Check size={14} />
            </button>
            <button
              className="icon-button mini-icon"
              type="button"
              title={t.cancel}
              onClick={() => setFolderFormOpen(false)}
            >
              <X size={14} />
            </button>
          </form>
        )}
        <label className="sidebar-search">
          <Search size={14} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.search}
          />
          {query && (
            <button
              className="search-clear"
              aria-label={t.clearSearch}
              onClick={() => setQuery("")}
            >
              <X size={13} />
            </button>
          )}
        </label>
        <details className="folder-color-panel">
          <summary><Palette size={14} />{t.folderColor}</summary>
          <div className="folder-color-controls">
            <select value={colorFolder} aria-label={t.folderColor} onChange={(event) => setColorFolder(event.target.value)}>
              {Array.from(new Set(["Unfiled", ...folders])).map((folder) => <option value={folder} key={folder}>{isRootFolder(folder) ? t.unfiled : folder}</option>)}
            </select>
            <label className="folder-color-input" title={t.folderColor}>
              <span style={{ backgroundColor: folderColor(colorFolder) }} />
              <input type="color" value={folderColor(colorFolder)} aria-label={`${t.folderColor}: ${colorFolder}`} onChange={(event) => assignFolderColor(event.target.value)} />
            </label>
            <button className="icon-button mini-icon" type="button" title={t.resetFolderColor} aria-label={t.resetFolderColor} disabled={!workspace.folderColors[colorFolder]} onClick={resetFolderColor}><X size={13} /></button>
          </div>
        </details>
        <div
          className="notes-scroll"
          onDragOver={(event) => {
            event.preventDefault();
            if (!(event.target as HTMLElement).closest(".folder-group")) setDragOverFolder("Unfiled");
          }}
          onDrop={(event) => handleNoteDrop(event, "Unfiled")}
        >
          {rootNotes.length > 0 && (
            <section
              className={`root-note-list ${dragOverFolder === "Unfiled" ? "folder-drop-target" : ""}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDragOverFolder("Unfiled");
              }}
              onDrop={(event) => handleNoteDrop(event, "Unfiled")}
            >
              {rootNotes.map(renderNoteRow)}
            </section>
          )}
          {sidebarFolders.map((folder) => {
            const segments = folder.split("/");
            const depth = segments.length - 1;
            const hasCollapsedAncestor = segments
              .slice(0, -1)
              .some((_segment, index) => collapsedFolders.includes(segments.slice(0, index + 1).join("/")));
            if (hasCollapsedAncestor) return null;
            const folderNotes = filteredNotes.filter(
              (note) => note.folder === folder,
            );
            if (!folderNotes.length && query) return null;
            const collapsed = collapsedFolders.includes(folder);
            const hasContents =
              sidebarNotes.some(
                (note) =>
                  note.folder === folder ||
                  note.folder.startsWith(`${folder}/`),
              ) || sidebarFolders.some((child) => child.startsWith(`${folder}/`));
            return (
              <section
                className={`folder-group ${dragOverFolder === folder ? "folder-drop-target" : ""}`}
                key={folder}
                style={{ paddingLeft: `${Math.min(depth, 5) * 12}px` }}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setDragOverFolder(folder);
                }}
                onDrop={(event) => handleNoteDrop(event, folder)}
              >
                <div className="folder-heading">
                  <button
                    className="folder-label"
                    aria-expanded={!collapsed}
                    onClick={() =>
                      setCollapsedFolders((current) =>
                        collapsed
                          ? current.filter((value) => value !== folder)
                          : [...current, folder],
                      )
                    }
                  >
                    <ChevronRight
                      className={`folder-chevron ${collapsed ? "" : "folder-chevron-open"}`}
                      size={13}
                    />
                    <Folder size={14} style={{ color: folderColor(folder) }} />
                    <span>{folder}</span>
                    <span className="folder-count">{folderNotes.length}</span>
                  </button>
                  <div className="folder-actions">
                    <button
                      className="icon-button mini-icon"
                      title={view === "projects" ? t.newProjectNote : t.newNote}
                      aria-label={`${view === "projects" ? t.newProjectNote : t.newNote}: ${folder}`}
                      onClick={() => void createNote(folder, view === "projects" ? selectedProject?.id : undefined)}
                    >
                      <FilePlus2 size={13} />
                    </button>
                    {view !== "projects" && folder !== "Unfiled" && folder !== "Sans dossier" && (
                      <>
                        <button
                          className="icon-button mini-icon"
                          title={t.createFolder}
                          aria-label={`${t.createFolder}: ${folder}`}
                          onClick={() => {
                            setFolderParent(folder);
                            setFolderFormOpen(true);
                          }}
                        >
                          <FolderPlus size={13} />
                        </button>
                        <button
                          className="icon-button mini-icon"
                          title={t.renameFolder}
                          aria-label={`${t.renameFolder}: ${folder}`}
                          onClick={() => {
                            setEditingFolder(folder);
                            setFolderRenameDraft(folder.split("/").pop() ?? folder);
                          }}
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          className="icon-button mini-icon folder-delete"
                          title={t.deleteFolder}
                          aria-label={`${t.deleteFolder}: ${folder}`}
                          disabled={hasContents}
                          onClick={() => void deleteFolder(folder)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {folderFormOpen && folderParent === folder && (
                  <form className="folder-inline-form" onSubmit={addFolder}>
                    <input
                      autoFocus
                      value={folderNameDraft}
                      onChange={(event) =>
                        setFolderNameDraft(event.target.value)
                      }
                      placeholder={t.folderName}
                      aria-label={t.folderName}
                    />
                    <button
                      className="icon-button mini-icon"
                      type="submit"
                      title={t.save}
                    >
                      <Check size={14} />
                    </button>
                    <button
                      className="icon-button mini-icon"
                      type="button"
                      title={t.cancel}
                      onClick={() => setFolderFormOpen(false)}
                    >
                      <X size={14} />
                    </button>
                  </form>
                )}
                {editingFolder === folder && (
                  <form className="folder-inline-form" onSubmit={renameFolder}>
                    <input
                      autoFocus
                      value={folderRenameDraft}
                      onChange={(event) =>
                        setFolderRenameDraft(event.target.value)
                      }
                      aria-label={t.renameFolder}
                    />
                    <button
                      className="icon-button mini-icon"
                      type="submit"
                      title={t.save}
                    >
                      <Check size={14} />
                    </button>
                    <button
                      className="icon-button mini-icon"
                      type="button"
                      title={t.cancel}
                      onClick={() => setEditingFolder("")}
                    >
                      <X size={14} />
                    </button>
                  </form>
                )}
                {!collapsed && folderNotes.map(renderNoteRow)}
              </section>
            );
          })}
          {filteredNotes.length === 0 && (query ? (
            <p className="empty-search">{t.noResults}</p>
          ) : (
            <div className="tree-empty-state">
              <FileText size={17} />
              <p>{view === "projects" && selectedProject ? t.noProjectNotes : t.noNotesYet}</p>
              {view === "projects" && selectedProject ? (
                <button type="button" onClick={() => void createProjectNote()}>
                  <Plus size={13} />{t.newProjectNote}
                </button>
              ) : view !== "projects" ? (
                <button type="button" onClick={() => void createNote()}>
                  <Plus size={13} />{t.newNote}
                </button>
              ) : null}
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <div className="appearance-row">
            <button
              className="appearance-button"
              title={theme === "light" ? t.dark : t.light}
              aria-label={theme === "light" ? t.dark : t.light}
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
              <span>{theme === "light" ? t.dark : t.light}</span>
            </button>
            <div className="language-switch" aria-label={t.language}>
              <button
                className={locale === "en" ? "language-active" : ""}
                onClick={() => setLocale("en")}
              >
                EN
              </button>
              <button
                className={locale === "fr" ? "language-active" : ""}
                onClick={() => setLocale("fr")}
              >
                FR
              </button>
            </div>
          </div>
          {installedVersion && <div className="installed-version">Crossvia {installedVersion}</div>}
        </div>
      </aside>
      {mobileOpen && (
        <button
          className="mobile-scrim"
          aria-label={t.hideMenu}
          onClick={() => setMobileOpen(false)}
        />
      )}
      <section className="main-shell">
        {availableVersion && availableVersion !== dismissedUpdateVersion && (
          <div className="update-notice" role="status" aria-live="polite">
            <div className="update-notice-copy">
              <strong>{t.updateAvailable.replace("{version}", availableVersion)}</strong>
            </div>
            <a
              href="https://czantoine.github.io/crossvia/operations/#update-an-installation"
              target="_blank"
              rel="noreferrer"
            >
              {t.updateInstructions}
            </a>
            <button
              type="button"
              className="icon-button update-notice-dismiss"
              aria-label={t.dismissUpdate}
              title={t.dismissUpdate}
              onClick={dismissUpdateNotice}
            >
              <X size={16} />
            </button>
          </div>
        )}
        <header className="topbar">
          <button
            className="icon-button mobile-menu"
            aria-label={t.showMenu}
            onClick={() => setMobileOpen(true)}
          >
            <Menu size={19} />
          </button>
          <div className="breadcrumbs">
            <span>{workspace.workspaceName}</span>
            <ChevronRight size={14} />
            <strong>
              {view === "notes"
                ? t.notes
                : view === "projects"
                  ? t.projects
                  : view === "graph"
                    ? t.graph
                    : t.statistics}
            </strong>
          </div>
          <div className="topbar-actions">
            {view === "projects" && (
              <label className="currency-control">
                <span>{t.currency}</span>
                <select
                  value={workspace.settings.currency}
                  aria-label={t.currency}
                  onChange={(event) =>
                    setWorkspace((current) => ({
                      ...current,
                      settings: {
                        ...current.settings,
                        currency: event.target.value,
                      },
                    }))
                  }
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="CAD">CAD</option>
                  <option value="GBP">GBP</option>
                </select>
              </label>
            )}
            <button
              className={`save-indicator save-${saveState}`}
              disabled={saveState !== "error"}
              onClick={() => {
                setRetryToken((current) => current + 1);
                setDirtyNoteIds([...dirtyNoteIds]);
              }}
            >
              <span className={`save-dot ${saveState}`} />
              {saveState === "saving"
                ? t.saving
                : saveState === "error"
                  ? t.saveError
                  : t.saved}
            </button>
            {view === "notes" && (
              <button
                className="primary-button top-new-note"
                onClick={createNote}
              >
                <Plus size={16} />
                {t.newNote}
              </button>
            )}
          </div>
        </header>
        <main className="page-content">
          {view === "notes" && selectedNote && (
            <div className="note-workspace page-enter">
              <div className="document-column">
                <div className="document-toolbar">
                  <div className="document-path">
                    <span>{selectedNote.filePath ?? selectedNote.folder}</span>
                    <ChevronRight size={13} />
                    <span>
                      {t.updated} {selectedNote.updated}
                    </span>
                  </div>
                  <select
                    className="folder-select"
                    value={selectedNote.folder}
                    aria-label={t.moveToFolder}
                    onChange={(event) =>
                      updateNote({ folder: event.target.value })
                    }
                  >
                    {Array.from(new Set(["Unfiled", ...folders])).map(
                      (folder) => (
                        <option value={folder} key={folder}>
                          {folder === "Unfiled" ? t.unfiled : folder}
                        </option>
                      ),
                    )}
                  </select>
                  <div className="document-actions">
                    <button
                      className="convert-project-button"
                      onClick={createProjectFromNote}
                    >
                      <FolderKanban size={14} />
                      {t.toProject}
                    </button>
                    <button
                      className="icon-button"
                      title={t.downloadMarkdown}
                      aria-label={t.downloadMarkdown}
                      onClick={downloadNote}
                    >
                      <Download size={15} />
                    </button>
                    <button
                      className="icon-button delete-note"
                      title={t.remove}
                      aria-label={t.remove}
                      onClick={() => void removeNote(selectedNote.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                <article className="document">
                  <input
                    className="title-input"
                    value={selectedNote.title}
                    onChange={(event) =>
                      updateNote({ title: event.target.value })
                    }
                    placeholder={t.titlePlaceholder}
                    aria-label={t.titlePlaceholder}
                  />
                  <div className="document-meta">
                    {!isRootFolder(selectedNote.folder) && (
                      <>
                        <span className="document-tag">
                          <Tag size={13} />
                          {selectedNote.folder}
                        </span>
                        <span className="meta-separator">·</span>
                      </>
                    )}
                    <span>{t.updated} {selectedNote.updated}</span>
                    {!noteUsesFolderColor(selectedNote) && <div className="note-color-picker" role="group" aria-label={t.noteColor}>
                      {noteColorOptions.map((option) => {
                        const label = locale === "fr" ? option.french : option.english;
                        return (
                          <button
                            type="button"
                            className="note-color-option"
                            key={option.value}
                            title={`${t.noteColor}: ${label}`}
                            aria-label={`${t.noteColor}: ${label}`}
                            aria-pressed={selectedNote.color === option.value}
                            onClick={() => updateNote({ color: option.value })}
                          >
                            <span style={{ backgroundColor: option.hex }} />
                          </button>
                        );
                      })}
                    </div>}
                  </div>
                  <div className="markdown-workbench">
                    <section className="markdown-source-pane">
                      <label className="markdown-pane-label" htmlFor={`markdown-${selectedNote.id}`}>
                        {t.markdown}
                      </label>
                      <div className="markdown-input-wrap">
                        <textarea
                          ref={markdownInput}
                          id={`markdown-${selectedNote.id}`}
                          className="markdown-input"
                          value={selectedNote.content}
                          onChange={(event) => {
                            updateNote({ content: event.target.value });
                            updateCompletion(event.target.value, event.target.selectionStart);
                          }}
                          onClick={(event) => updateCompletion(event.currentTarget.value, event.currentTarget.selectionStart)}
                          onKeyUp={(event) => {
                            if (!["ArrowUp", "ArrowDown", "Enter", "Escape"].includes(event.key)) {
                              updateCompletion(event.currentTarget.value, event.currentTarget.selectionStart);
                            }
                          }}
                          onKeyDown={(event) => {
                            if (!completion || !completionItems.length) return;
                            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                              event.preventDefault();
                              const direction = event.key === "ArrowDown" ? 1 : -1;
                              setCompletion({
                                ...completion,
                                selectedIndex: (completion.selectedIndex + direction + completionItems.length) % completionItems.length,
                              });
                            } else if (event.key === "Enter") {
                              event.preventDefault();
                              insertCompletion(completionItems[completion.selectedIndex]);
                            } else if (event.key === "Escape") {
                              setCompletion(null);
                            }
                          }}
                          onBlur={() => setCompletion(null)}
                          aria-autocomplete="list"
                          aria-expanded={Boolean(completion && completionItems.length)}
                          aria-controls="markdown-completions"
                          aria-activedescendant={completionItems[completion?.selectedIndex ?? -1] ? `completion-${completionItems[completion?.selectedIndex ?? 0].id}` : undefined}
                          placeholder={t.contentPlaceholder}
                          aria-label={t.contentPlaceholder}
                          spellCheck
                        />
                        {completion && completionItems.length > 0 && (
                          <div className={`markdown-completions${completion.kind === "finance" ? " markdown-completions-finance" : ""}`} id="markdown-completions" role="listbox" aria-label={completion.kind === "person" ? t.peopleSuggestions : completion.kind === "finance" ? t.financeCommands : t.noteSuggestions}>
                            <span className="markdown-completions-heading">{completion.kind === "person" ? t.peopleSuggestions : completion.kind === "finance" ? t.financeCommands : t.noteSuggestions}</span>
                            {completionItems.map((item, index) => (
                              <button
                                type="button"
                                id={`completion-${item.id}`}
                                className={`markdown-completion-option${completion.selectedIndex === index ? " is-active" : ""}`}
                                key={item.id}
                                role="option"
                                aria-selected={completion.selectedIndex === index}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => insertCompletion(item)}
                              >
                                {completion.kind === "person" ? <Users size={14} /> : completion.kind === "finance" ? <WalletCards size={14} /> : <FileText size={14} />}
                                <span>{item.label}</span>
                                <small>{item.detail}</small>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </section>
                    <section className="markdown-output-pane" aria-live="polite">
                      <span className="markdown-pane-label">{t.livePreview}</span>
                      <div className="markdown-preview">
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            a: ({ href, children }) =>
                              href?.startsWith("https://crossvia.local/note/") ? (
                                <a
                                  href={href}
                                  onClick={(event) => {
                                    event.preventDefault();
                                    openLinkedNote(
                                      decodeURIComponent(
                                        href.slice(
                                          "https://crossvia.local/note/".length,
                                        ),
                                      ),
                                    );
                                  }}
                                >
                                  {children}
                                </a>
                              ) : href?.startsWith("https://crossvia.local/team/") ? (
                                <a
                                  href={href}
                                  onClick={(event) => {
                                    event.preventDefault();
                                    const projectId = decodeURIComponent(href.slice("https://crossvia.local/team/".length).split("/")[0]);
                                    if (!workspace.projects.some((project) => project.id === projectId)) return;
                                    setSelectedProjectId(projectId);
                                    setView("projects");
                                  }}
                                >
                                  {children}
                                </a>
                              ) : (
                                <a href={href} target="_blank" rel="noreferrer">
                                  {children}
                                </a>
                              ),
                          }}
                        >
                          {notePreviewMarkdown(selectedNote.content, workspace.notes, workspace.projects)}
                        </ReactMarkdown>
                      </div>
                    </section>
                  </div>
                </article>
                <div className="document-footer">
                  <span>
                    <Check size={14} />
                    {t.saved}
                  </span>
                  <div className="document-footer-summary">
                    <span>
                      {
                        selectedNote.content.trim().split(/\s+/).filter(Boolean)
                          .length
                      }{" "}
                      {t.word}
                    </span>
                    {noteTaggedPeople.length > 0 && (
                      <div className="document-tagged-people" aria-label={t.taggedPeople}>
                        {noteTaggedPeople.map((person) => (
                          <button
                            type="button"
                            className="document-tagged-person"
                            key={person.id}
                            title={`${person.name} · ${person.details.role} · ${person.project.name}`}
                            aria-label={`${person.name}, ${person.details.role}, ${person.project.name}`}
                            onClick={() => {
                              setSelectedProjectId(person.project.id);
                              setView("projects");
                            }}
                          >
                            <Users size={12} />
                            <span>
                              <strong>{person.name}</strong>
                              <small>{person.details.role} · {person.project.name}</small>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <aside className="context-rail">
                <div className="rail-heading">
                  <h2>{t.connections}</h2>
                  <span className="rail-count">{noteLinks.length}</span>
                </div>
                {noteLinks.length ? (
                  <div className="connection-list">
                    {noteLinks.map((note) => (
                      <button
                        key={note.id}
                        className="connection-card"
                        onClick={() => openLinkedNote(note.title)}
                      >
                        <span className={`connection-mark mark-${note.color}`} style={{ color: noteDisplayColor(note), backgroundColor: `${noteDisplayColor(note)}22` }}>
                          <GitFork size={15} />
                        </span>
                        <span className="connection-copy">
                          <strong>{note.title}</strong>
                          <small>{note.folder}</small>
                        </span>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="rail-empty">{t.noConnections}</p>
                )}
                {linkedProjects.length > 0 && (
                  <>
                    <div className="rail-heading related-project-heading">
                      <h2>{t.linkedProjects}</h2>
                      <span className="rail-count">{linkedProjects.length}</span>
                    </div>
                    <div className="connection-list">
                      {linkedProjects.map((project) => (
                        <button
                          key={project.id}
                          className="connection-card"
                          onClick={() => {
                            setSelectedProjectId(project.id);
                            setView("projects");
                          }}
                        >
                          <span className="connection-mark project-connection-mark">{project.icon ?? "📁"}</span>
                          <span className="connection-copy">
                            <strong>{project.name}</strong>
                            <small>{t.openProject}</small>
                          </span>
                          <ChevronRight size={15} />
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <button
                  className="open-graph-link"
                  onClick={() => setView("graph")}
                >
                  <Network size={15} />
                  {t.graph}
                  <ArrowUpRight size={14} />
                </button>
                <div className="rail-tip">
                  <CircleHelp size={15} />
                  <span>{t.startHere}</span>
                </div>
              </aside>
            </div>
          )}

          {view === "graph" && (
            <GraphCanvas
              nodes={graphNodes}
              selectedNoteId={selectedNote?.id}
              labels={t}
              key={selectedSpaceId}
              spaceId={selectedSpaceId}
              onSelectNote={(id) => {
                setSelectedNoteId(id);
                setView("notes");
              }}
              onSelectTeamMember={(projectId) => {
                setSelectedProjectId(projectId);
                setView("projects");
              }}
              onMoveNode={(id, point) =>
                setWorkspace((current) => ({
                  ...current,
                  graphPositions: { ...current.graphPositions, [id]: point },
                }))
              }
              onResetPositions={() =>
                setWorkspace((current) => ({ ...current, graphPositions: {} }))
              }
              onCreateNote={() => void createNote()}
            />
          )}

          {view === "statistics" && (
            <section className="statistics-page page-enter">
              <div className="page-heading-row">
                <div>
                  <p className="eyebrow">{t.statisticsEyebrow}</p>
                  <h1>{t.statistics}</h1>
                  <p className="page-subtitle">{workspace.workspaceName}</p>
                </div>
              </div>
              <div className="statistics-summary">
                <div className="statistics-metric"><span>{t.notes}</span><strong>{workspace.notes.length}</strong></div>
                <div className="statistics-metric"><span>{t.statisticsNoteLinks}</span><strong>{statisticsLinks.size}</strong></div>
                <div className="statistics-metric"><span>{t.statisticsFolders}</span><strong>{folderPaths.length}</strong></div>
                <div className="statistics-metric"><span>{t.statisticsLinkedNotes}</span><strong>{connectedNoteCount}</strong></div>
              </div>
              <div className="statistics-grid">
                <section className="statistics-section">
                  <div className="statistics-section-heading">
                    <h2>{t.statisticsTopConnected}</h2>
                    <span>{mostConnectedNotes.length}</span>
                  </div>
                  {mostConnectedNotes.length ? mostConnectedNotes.map((entry) => (
                    <button
                      type="button"
                      className="statistics-note-row"
                      key={entry.note.id}
                      onClick={() => { setSelectedNoteId(entry.note.id); setView("notes"); }}
                    >
                      <span>{entry.note.title}</span>
                      <span>{entry.connections} {entry.connections === 1 ? t.statisticsLinkSingular : t.statisticsLinks}</span>
                    </button>
                  )) : <p className="statistics-empty">{t.statisticsNoConnected}</p>}
                </section>
                <section className="statistics-section">
                  <div className="statistics-section-heading">
                    <h2>{t.statisticsFolderBreakdown}</h2>
                    <span>{folderPaths.length}</span>
                  </div>
                  {rootNoteCount > 0 && (
                    <div className="statistics-folder-row">
                      <span className="statistics-folder-name"><Folder size={14} />{t.unfiled}</span>
                      <span className="statistics-folder-count">{rootNoteCount} {rootNoteCount === 1 ? t.statisticsNoteSingular : t.notes}</span>
                      <div className="statistics-bar"><span style={{ width: `${Math.max(5, rootNoteCount / Math.max(rootNoteCount, ...folderStatistics.map((folder) => folder.noteCount), 1) * 100)}%` }} /></div>
                    </div>
                  )}
                  {folderStatistics.length ? folderStatistics.map((folder) => (
                    <div className="statistics-folder-row" key={folder.folderPath}>
                      <span className="statistics-folder-name" style={{ paddingLeft: `${Math.min(folder.depth - 1, 4) * 12}px` }}>
                        <Folder size={14} style={{ color: folderColor(folder.folderPath) }} />{folder.folderPath}
                      </span>
                      <span className="statistics-folder-count">{folder.noteCount} {folder.noteCount === 1 ? t.statisticsNoteSingular : t.notes}</span>
                      <div className="statistics-bar"><span style={{ width: `${folder.noteCount ? Math.max(5, folder.noteCount / Math.max(rootNoteCount, ...folderStatistics.map((item) => item.noteCount), 1) * 100) : 0}%` }} /></div>
                    </div>
                  )) : rootNoteCount === 0 && <p className="statistics-empty">{t.statisticsNoFolders}</p>}
                </section>
              </div>
            </section>
          )}

          {view === "projects" && (
            <section className="projects-page page-enter">
              <div className="page-heading-row project-heading">
                <div>
                  <p className="eyebrow">{t.projectEyebrow}</p>
                  <h1>{t.projects}</h1>
                  <p className="page-subtitle">{t.startHere}</p>
                </div>
                <button className="primary-button" onClick={createProject}>
                  <Plus size={16} />
                  {t.newProject}
                </button>
              </div>
              <div className="project-layout">
                <div className="project-list-panel">
                  <div className="panel-caption">
                    {t.overview}
                    <span>{workspace.projects.length}</span>
                  </div>
                  <div className="project-switcher-control-wrap">
                    <select
                      className="project-switcher-control"
                      value={selectedProject?.id ?? ""}
                      aria-label={t.switchProject}
                      onChange={(event) => setSelectedProjectId(event.target.value)}
                      disabled={!workspace.projects.length}
                    >
                      {workspace.projects.map((project) => (
                        <option key={project.id} value={project.id}>{project.name}</option>
                      ))}
                    </select>
                    <ChevronDown size={15} aria-hidden="true" />
                  </div>
                  {workspace.projects.map((project, index) => {
                    const revenue = projectTotal(project.entries, "revenue");
                    const costs = projectTotal(project.entries, "expense") + projectMemberSalaryTotal(project);
                    return (
                      <button
                        key={project.id}
                        className={`project-list-item ${selectedProject?.id === project.id ? "project-selected" : ""}`}
                        onClick={() => setSelectedProjectId(project.id)}
                      >
                        <span
                          className={`project-symbol project-symbol-${index % 3}`}
                        >
                          <span>{project.icon ?? "📁"}</span>
                        </span>
                        <span className="project-list-copy">
                          <strong>{project.name}</strong>
                          <small>{projectStatus(project.status)}</small>
                        </span>
                        <span className="project-mini-net">
                          {formatMoney(revenue - costs)}
                        </span>
                      </button>
                    );
                  })}
                  {workspace.projects.length === 0 && (
                    <div className="empty-project-list">
                      <FolderKanban size={22} />
                      <p>{t.emptyProject}</p>
                    </div>
                  )}
                </div>
                {selectedProject ? (
                  <div className="project-detail">
                    <div className="project-detail-header">
                      <div className="emoji-picker-anchor">
                        <button
                          type="button"
                          className="project-icon-button"
                          title={t.projectIcon}
                          aria-label={t.projectIcon}
                          onClick={() => setOpenEmojiPickerFor((current) => current === selectedProject.id ? null : selectedProject.id)}
                        >{selectedProject.icon ?? "📁"}</button>
                        {openEmojiPickerFor === selectedProject.id && (
                          <div className="emoji-picker" role="group" aria-label={t.chooseEmoji}>
                            {emojiOptions.map((emoji) => (
                              <button
                                type="button"
                                key={emoji}
                                title={`${t.chooseEmoji}: ${emoji}`}
                                aria-label={`${t.chooseEmoji}: ${emoji}`}
                                onClick={() => {
                                  setWorkspace((current) => ({
                                    ...current,
                                    projects: current.projects.map((project) => project.id === selectedProject.id ? { ...project, icon: emoji } : project),
                                  }));
                                  setOpenEmojiPickerFor(null);
                                }}
                              >{emoji}</button>
                            ))}
                            <button
                              type="button"
                              className="emoji-reset"
                              onClick={() => {
                                setWorkspace((current) => ({
                                  ...current,
                                  projects: current.projects.map((project) => project.id === selectedProject.id ? { ...project, icon: "📁" } : project),
                                }));
                                setOpenEmojiPickerFor(null);
                              }}
                            ><RotateCcw size={14} />{t.resetEmoji}</button>
                          </div>
                        )}
                      </div>
                      <div className="project-title-fields">
                        <input
                          className="project-name-input"
                          value={selectedProject.name}
                          onChange={(event) =>
                            setWorkspace((current) => ({
                              ...current,
                              projects: current.projects.map((project) =>
                                project.id === selectedProject.id
                                  ? { ...project, name: event.target.value }
                                  : project,
                              ),
                            }))
                          }
                          aria-label={t.projectPlaceholder}
                        />
                        <input
                          className="project-description-input"
                          value={selectedProject.description}
                          onChange={(event) =>
                            setWorkspace((current) => ({
                              ...current,
                              projects: current.projects.map((project) =>
                                project.id === selectedProject.id
                                  ? {
                                      ...project,
                                      description: event.target.value,
                                    }
                                  : project,
                              ),
                            }))
                          }
                          placeholder={t.descriptionPlaceholder}
                          aria-label={t.descriptionPlaceholder}
                        />
                      </div>
                      <select
                        className="status-select"
                        value={selectedProject.status === "Planification" ? "Planning" : selectedProject.status}
                        aria-label={t.projectStatus}
                        onChange={(event) => setWorkspace((current) => ({
                          ...current,
                          projects: current.projects.map((project) => project.id === selectedProject.id ? { ...project, status: event.target.value } : project),
                        }))}
                      >
                        <option value="Planning">{t.planningStatus}</option>
                        <option value="In progress">{t.progressStatus}</option>
                        <option value="Completed">{t.completedStatus}</option>
                        <option value="On hold">{t.onHoldStatus}</option>
                      </select>
                      <button type="button" className="icon-button delete-project-button" title={t.deleteProject} aria-label={t.deleteProject} onClick={deleteProject}>
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="tasks-section">
                      <div className="section-title-row">
                        <div>
                          <p className="eyebrow">{t.tasksEyebrow}</p>
                          <h2>{t.tasks}</h2>
                        </div>
                        <span className="team-count">
                          {
                            (selectedProject.tasks ?? []).filter(
                              (task) => task.done,
                            ).length
                          }
                          /{(selectedProject.tasks ?? []).length}
                        </span>
                      </div>
                      <div className="project-linked-pages">
                        <div className="project-linked-heading">
                          <span>{t.linkedPages}</span>
                          <span className="project-note-select-wrap">
                            <select
                              value=""
                              aria-label={t.attachNote}
                              onChange={(event) => attachNoteToProject(event.target.value)}
                            >
                              <option value="" disabled>{t.attachNote}</option>
                              {workspace.notes.filter((note) => !projectNoteIds(selectedProject).includes(note.id)).map((note) => (
                                <option value={note.id} key={note.id}>{note.title}</option>
                              ))}
                            </select>
                            <ChevronDown size={13} aria-hidden="true" />
                          </span>
                        </div>
                        {projectNoteIds(selectedProject).length ? (
                          <div className="project-note-list">
                            {projectNoteIds(selectedProject).map((noteId) => {
                              const note = workspace.notes.find((item) => item.id === noteId);
                              if (!note) return null;
                              return (
                                <div className="project-note-item" key={note.id}>
                                                                      <button className="project-note-link" onClick={() => { setSelectedNoteId(note.id); setView("notes"); }}>
                                    <FileText size={13} />
                                    <span>{note.title}</span>
                                    <ArrowUpRight size={12} />
                                  </button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.unlinkNote}: ${note.title}`} aria-label={`${t.unlinkNote}: ${note.title}`} onClick={() => unlinkNoteFromProject(note.id)}><X size={13} /></button>
                                </div>
                              );
                            })}
                          </div>
                        ) : <p className="project-no-pages">{t.noLinkedPages}</p>}
                      </div>
                      <div className="task-list">
                        {(selectedProject.tasks ?? []).map((task) => (
                          <div className={`task-row ${task.done ? "task-done" : ""}`} key={task.id}>
                            <input type="checkbox" checked={task.done} aria-label={task.text} onChange={() => toggleTask(task.id)} />
                            {editingTaskId === task.id ? (
                              <>
                                <input className="task-edit-input" value={taskEditDraft} aria-label={t.editTask} onChange={(event) => setTaskEditDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") saveTaskEdit(); }} />
                                <div className="row-actions">
                                  <button type="button" className="icon-button mini-icon" title={t.save} aria-label={t.save} onClick={saveTaskEdit}><Check size={13} /></button>
                                  <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingTaskId("")}><X size={13} /></button>
                                </div>
                              </>
                            ) : (
                              <>
                                <span>{task.text}</span>
                                <div className="row-actions">
                                  <button type="button" className="icon-button mini-icon" title={`${t.editTask}: ${task.text}`} aria-label={`${t.editTask}: ${task.text}`} onClick={() => { setEditingTaskId(task.id); setTaskEditDraft(task.text); }}><Pencil size={12} /></button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.removeTask}: ${task.text}`} aria-label={`${t.removeTask}: ${task.text}`} onClick={() => removeTask(task.id)}><Trash2 size={12} /></button>
                                </div>
                              </>
                            )}
                          </div>
                        ))}
                      </div>
                      <form className="add-task-form" onSubmit={addTask}>
                        <input
                          value={taskDraft}
                          onChange={(event) => setTaskDraft(event.target.value)}
                          placeholder={t.taskPlaceholder}
                          aria-label={t.addTask}
                        />
                        <button
                          className="icon-button add-entry-button"
                          type="submit"
                          title={t.addTask}
                          aria-label={t.addTask}
                        >
                          <Plus size={16} />
                        </button>
                      </form>
                    </div>
                    <div className="finance-section">
                      <div className="section-title-row">
                        <div>
                          <p className="eyebrow">{t.projectionPeriod}</p>
                          <h2>{t.finances}</h2>
                        </div>
                        <WalletCards size={19} />
                      </div>
                      {(() => {
                        const revenue = projectTotal(
                          selectedProject.entries,
                          "revenue",
                        );
                        const costs = projectTotal(
                          selectedProject.entries,
                          "expense",
                        ) + projectMemberSalaryTotal(selectedProject);
                        const net = revenue - costs;
                        return (
                          <div className="finance-cards">
                            <div className="finance-card revenue-card">
                              <span>{t.projectedRevenue}</span>
                              <strong>{formatMoney(revenue)}</strong>
                              <small>
                                <ArrowUpRight size={13} />
                                {t.forecast}
                              </small>
                            </div>
                            <div className="finance-card cost-card">
                              <span>{t.costs}</span>
                              <strong>{formatMoney(costs)}</strong>
                              <small>
                                <ArrowDownRight size={13} />
                                {t.plannedCosts}
                              </small>
                            </div>
                            <div
                              className={`finance-card net-card ${net < 0 ? "negative-net" : ""}`}
                            >
                              <span>{t.net}</span>
                              <strong>{formatMoney(net)}</strong>
                              <small>
                                <CalendarDays size={13} />
                                {t.projectionPeriod}
                              </small>
                            </div>
                          </div>
                        );
                      })()}
                      <div className="ledger-list">
                        <div className="ledger-head">
                          <span>{t.finances}</span>
                          <span>{t.amount}</span>
                        </div>
                                                  {selectedProject.members.map((member, index) => {
                                                    const details = projectMemberDetails(selectedProject, index);
                                                    if (!details.salaryAmount) return null;
                                                    const annualSalary = details.salaryAmount * (details.salaryFrequency === "monthly" ? 12 : 1);
                                                    return (
                                                      <div className="ledger-row team-salary-row" key={`team-salary-${index}`}>
                                                        <span className="ledger-icon expense" />
                                                        <span className="ledger-label">{member} · {t.teamSalary}</span>
                                                        <span className="ledger-frequency">{t.annual}</span>
                                                        <span className="ledger-amount expense">−{formatMoney(annualSalary)}</span>
                                                      </div>
                                                    );
                                                  })}
                        {selectedProject.entries.map((entry) => editingEntryId === entry.id ? (
                          <form className="ledger-edit-row" key={entry.id} onSubmit={saveEntryEdit}>
                            <input value={entryEditDraft.label} aria-label={t.lineName} onChange={(event) => setEntryEditDraft((current) => ({ ...current, label: event.target.value }))} />
                            <select value={entryEditDraft.kind} aria-label={t.expense} onChange={(event) => setEntryEditDraft((current) => ({ ...current, kind: event.target.value as Entry["kind"] }))}>
                              <option value="expense">{t.expense}</option>
                              <option value="revenue">{t.revenue}</option>
                            </select>
                            <select value={entryEditDraft.frequency} aria-label={t.frequency} onChange={(event) => setEntryEditDraft((current) => ({ ...current, frequency: event.target.value as NonNullable<Entry["frequency"]> }))}>
                              <option value="one-time">{t.oneTime}</option>
                              <option value="monthly">{t.monthly}</option>
                              <option value="annual">{t.annual}</option>
                            </select>
                            <input type="number" min="0.01" step="0.01" value={entryEditDraft.amount} aria-label={t.amount} onChange={(event) => setEntryEditDraft((current) => ({ ...current, amount: event.target.value }))} />
                            <div className="row-actions">
                              <button type="submit" className="icon-button mini-icon" title={t.save} aria-label={t.save}><Check size={13} /></button>
                              <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingEntryId("")}><X size={13} /></button>
                            </div>
                          </form>
                        ) : (
                          <div className="ledger-row" key={entry.id}>
                            <span className={`ledger-icon ${entry.kind}`} />
                            <span className="ledger-label">{entry.label}</span>
                            <span className="ledger-frequency">
                              {entry.frequency === "monthly" ? t.monthly : entry.frequency === "annual" ? t.annual : t.oneTime}
                            </span>
                            <span className={`ledger-amount ${entry.kind}`}>
                              {entry.kind === "revenue" ? "+" : "−"}{formatMoney(entry.amount)}
                            </span>
                            <div className="row-actions">
                              {entry.sourceNoteId ? (
                                <button type="button" className="icon-button mini-icon" title={t.editInNote} aria-label={t.editInNote} onClick={() => { setSelectedNoteId(entry.sourceNoteId!); setView("notes"); }}><FileText size={12} /></button>
                              ) : (
                                <>
                                  <button type="button" className="icon-button mini-icon" title={`${t.editEntry}: ${entry.label}`} aria-label={`${t.editEntry}: ${entry.label}`} onClick={() => beginEntryEdit(entry)}><Pencil size={12} /></button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.removeEntry}: ${entry.label}`} aria-label={`${t.removeEntry}: ${entry.label}`} onClick={() => removeEntry(entry.id)}><Trash2 size={12} /></button>
                                </>
                              )}
                            </div>
                          </div>
                        ))}
                        {!selectedProject.entries.length && projectMemberSalaryTotal(selectedProject) === 0 && (
                          <p className="empty-ledger">{t.noEntries}</p>
                        )}
                        <form className="add-entry-form" onSubmit={addEntry}>
                          <input
                            value={entryDraft.label}
                            onChange={(event) =>
                              setEntryDraft((current) => ({
                                ...current,
                                label: event.target.value,
                              }))
                            }
                            placeholder={t.linePlaceholder}
                            aria-label={t.lineName}
                          />
                          <select
                            value={entryDraft.kind}
                            onChange={(event) =>
                              setEntryDraft((current) => ({
                                ...current,
                                kind: event.target.value as Entry["kind"],
                              }))
                            }
                            aria-label={t.expense}
                          >
                            <option value="expense">{t.expense}</option>
                            <option value="revenue">{t.revenue}</option>
                          </select>
                          <select
                            value={entryDraft.frequency}
                            onChange={(event) =>
                              setEntryDraft((current) => ({
                                ...current,
                                frequency: event.target.value as NonNullable<
                                  Entry["frequency"]
                                >,
                              }))
                            }
                            aria-label={t.frequency}
                          >
                            <option value="one-time">{t.oneTime}</option>
                            <option value="monthly">{t.monthly}</option>
                            <option value="annual">{t.annual}</option>
                          </select>
                          <label className="amount-input">
                            <span>{workspace.settings.currency}</span>
                            <input
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={entryDraft.amount}
                              onChange={(event) =>
                                setEntryDraft((current) => ({
                                  ...current,
                                  amount: event.target.value,
                                }))
                              }
                              placeholder="0.00"
                              aria-label={t.amount}
                            />
                          </label>
                          <button
                            className="icon-button add-entry-button"
                            type="submit"
                            title={t.addLine}
                            aria-label={t.addLine}
                          >
                            <Plus size={17} />
                          </button>
                        </form>
                      </div>
                    </div>
                    <div className="team-section">
                      <div className="section-title-row">
                        <div>
                          <p className="eyebrow">{t.teamEyebrow}</p>
                          <h2>{t.team}</h2>
                        </div>
                        <span className="team-count">
                          <Users size={14} />
                          {selectedProject.members.length}
                        </span>
                      </div>
                      <div className="team-list">
                        {selectedProject.members.map((member, index) => {
                          const details = projectMemberDetails(selectedProject, index);
                          const role = details.role === "Project lead" ? t.projectLead : details.role === "Contributor" ? t.contributor : details.role;
                          return (
                          <div className={`team-member-card ${editingMemberIndex === index ? "team-member-card-editing" : ""}`} key={`${member}-${index}`}>
                            {editingMemberIndex === index ? (
                              <form className="team-member-edit" onSubmit={saveMemberEdit}>
                                <label>{t.memberName}<input autoFocus value={memberEditDraft.name} aria-label={t.memberName} onChange={(event) => setMemberEditDraft((current) => ({ ...current, name: event.target.value }))} /></label>
                                <label>{t.memberRole}<input value={memberEditDraft.role} aria-label={t.memberRole} onChange={(event) => setMemberEditDraft((current) => ({ ...current, role: event.target.value }))} /></label>
                                <div className="member-color-field">
                                  <span>{t.memberColor}</span>
                                  <div className="note-color-picker" role="group" aria-label={t.memberColor}>
                                    {noteColorOptions.map((option) => {
                                      const label = locale === "fr" ? option.french : option.english;
                                      return (
                                        <button
                                          type="button"
                                          className="note-color-option"
                                          key={option.value}
                                          title={`${t.memberColor}: ${label}`}
                                          aria-label={`${t.memberColor}: ${label}`}
                                          aria-pressed={memberEditDraft.color === option.value}
                                          onClick={() => setMemberEditDraft((current) => ({ ...current, color: option.value }))}
                                        >
                                          <span style={{ backgroundColor: option.hex }} />
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                                <label>{t.salaryAmount}<span className="member-salary-fields"><span>{workspace.settings.currency}</span><input type="number" min="0" step="0.01" value={memberEditDraft.salaryAmount} aria-label={t.salaryAmount} onChange={(event) => setMemberEditDraft((current) => ({ ...current, salaryAmount: event.target.value }))} /><select value={memberEditDraft.salaryFrequency} aria-label={t.salaryFrequency} onChange={(event) => setMemberEditDraft((current) => ({ ...current, salaryFrequency: event.target.value as MemberEditDraft["salaryFrequency"] }))}><option value="monthly">{t.monthly}</option><option value="annual">{t.annual}</option></select></span></label>
                                <details className="member-note-links">
                                  <summary>{t.linkedPages} ({memberEditDraft.noteIds.length})</summary>
                                  {workspace.notes.map((note) => (
                                    <label key={note.id}><input type="checkbox" checked={memberEditDraft.noteIds.includes(note.id)} onChange={(event) => setMemberEditDraft((current) => ({ ...current, noteIds: event.target.checked ? [...current.noteIds, note.id] : current.noteIds.filter((id) => id !== note.id) }))} />{note.title}</label>
                                  ))}
                                </details>
                                <div className="row-actions">
                                  <button type="submit" className="icon-button mini-icon" title={t.save} aria-label={t.save}><Check size={13} /></button>
                                  <button type="button" className="icon-button mini-icon" title={t.cancel} aria-label={t.cancel} onClick={() => setEditingMemberIndex(null)}><X size={13} /></button>
                                </div>
                              </form>
                            ) : (
                              <>
                                <div className="team-member">
                                  <span className="member-avatar" style={{ backgroundColor: `${noteColorHex(details.color)}22`, color: noteColorHex(details.color) }}>
                                    {member.split(" ").map((part) => part[0]).join("").slice(0, 2)}
                                  </span>
                                  <strong>{member}</strong>
                                  <span>{role}</span>
                                  {details.salaryAmount > 0 && <small>{formatMoney(details.salaryAmount)} / {details.salaryFrequency === "monthly" ? t.monthly : t.annual}</small>}
                                </div>
                                <div className="row-actions">
                                  <button type="button" className="icon-button mini-icon" title={`${t.editMember}: ${member}`} aria-label={`${t.editMember}: ${member}`} onClick={() => { setEditingMemberIndex(index); setMemberEditDraft({ name: member, role: details.role === "Project lead" ? t.projectLead : details.role === "Contributor" ? t.contributor : details.role, salaryAmount: details.salaryAmount ? String(details.salaryAmount) : "", salaryFrequency: details.salaryFrequency, noteIds: details.noteIds, color: details.color }); }}><Pencil size={12} /></button>
                                  <button type="button" className="icon-button mini-icon" title={`${t.removeMember}: ${member}`} aria-label={`${t.removeMember}: ${member}`} onClick={() => removeMember(index)}><Trash2 size={12} /></button>
                                </div>
                              </>
                            )}
                          </div>
                          );
                        })}
                      </div>
                      <form className="add-person-form" onSubmit={addPerson}>
                        <div className="add-person-icon">
                          <Plus size={15} />
                        </div>
                        <input
                          value={personDraft}
                          onChange={(event) =>
                            setPersonDraft(event.target.value)
                          }
                          placeholder={t.memberPlaceholder}
                          aria-label={t.addPerson}
                        />
                        <button type="submit" disabled={!personDraft.trim()}>
                          {t.addPerson}
                        </button>
                      </form>
                    </div>
                  </div>
                ) : (
                  <div className="project-empty-state">
                    <FolderKanban size={28} />
                    <p>{t.emptyProject}</p>
                    <button className="primary-button" onClick={createProject}>
                      <Plus size={16} />
                      {t.newProject}
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}
        </main>
      </section>
    </div>
  );
}

export default App;
