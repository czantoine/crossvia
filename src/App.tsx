import { lazy, Suspense } from 'react'

const GraphCanvas = lazy(() => import('./GraphCanvas'))
const StatisticsView = lazy(() => import('./views/StatisticsView'))
const CalendarView = lazy(() => import('./views/CalendarView'))
const BudgetView = lazy(() => import('./views/BudgetView'))
const ProjectsView = lazy(() => import('./views/ProjectsView'))
const NotesView = lazy(() => import('./views/NotesView'))
import {
  useEffect,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type DragEvent,
  type MouseEvent,
} from "react";
import ReactMarkdown from "react-markdown";
import { ApiError, apiRequest, spaceApiRequest, spaceApiUrl } from "./api";
import { flushMutationQueue, queueMutation } from "./offlineQueue";
import {
  defaultMemberDetails,
  monthKeyOffset,
  monthOffset,
  normalizeProject,
  normalizedMonthlyAmount,
  parseFinanceAmount,
  parseFinanceFrequency,
  projectMemberDetails,
  projectNoteIds,
} from "./projectUtils";
import {
  noteColorHex,
  noteColorOptions,
  resolveFolderLink,
  resolveNoteLink,
} from "./utils";
import type {
  BudgetCategory,
  BudgetGranularity,
  BudgetHorizonUnit,
  BudgetTaxMode,
  CalendarEvent,
  CalendarRecurrence,
  CompletionItem,
  CompletionState,
  Entry,
  Investment,
  Liability,
  Locale,
  MemberDetails,
  MemberEditDraft,
  Note,
  NoteFinanceKind,
  ParsedEntry,
  ParsedLiability,
  Project,
  Space,
  TaggedPerson,
  Task,
  Theme,
  UpdateStatus,
  View,
  Workspace,
} from "./types";
import type { CalendarEventDraft } from './views/CalendarView'
import remarkGfm from "remark-gfm";
import {
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Download,
  FilePlus2,
  FileText,
  Folder,
  FolderKanban,
  FolderPlus,
  Menu,
  Moon,
  Network,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sun,
  Trash2,
  Upload,
  WalletCards,
  X,
} from "lucide-react";
import "./App.css";

const updateCheckIntervalMs = 24 * 60 * 60 * 1000;
const dismissedUpdateStorageKey = "crossvia-dismissed-update";

const emojiOptions = [
  "📁", "🗂️", "🧭", "🧠", "💡", "✨", "🎯", "📌", "📝", "📚", "📖", "🔖",
  "🚀", "🛰️", "🛠️", "⚙️", "💻", "📱", "🔬", "🧪", "🧬", "📊", "📈", "💰",
  "🎨", "🖌️", "🎭", "🎬", "🎵", "🎧", "📷", "🎤", "🎹", "🧩", "🕹️", "🎮",
  "🌱", "🍃", "🌍", "🌊", "🌤️", "🔥", "🌙", "🌻", "🏡", "🏗️", "🤝", "🏆",
];

const starter: Workspace = {
  revision: 0,
  workspaceName: "My workspace",
  folders: [],
  folderColors: {},
  graphPositions: {},
  settings: { locale: "en", theme: "light", currency: "USD", openingBalance: 0, vatRate: 20 },
  notes: [],
  events: [],
  projects: [],
};

const words = {
  en: {
    notes: "Notes",
    projects: "Projects",
    calendar: "Calendar",
    scheduledDate: "Date",
    calendarEyebrow: "YOUR DATES, IN CONTEXT",
    calendarSubtitle: "See your dated notes across the month.",
    calendarAgenda: "Agenda",
    calendarEmpty: "Nothing scheduled. Add an event or date a note.",
    calendarNoNotes: "Nothing scheduled for this day.",
    calendarNewNote: "New note for this day",
    calendarNewEvent: "New event",
    calendarEditEvent: "Edit event",
    calendarSaveEvent: "Save event",
    calendarEventTitle: "Event title",
    calendarEventDate: "Date",
    calendarEventStartDate: "Start date",
    calendarEventEndDate: "End date",
    calendarEventStart: "Starts",
    calendarEventEnd: "Ends",
    calendarEventTimeZone: "Time zone",
    calendarEventRecurrence: "Repeats",
    calendarEventUntil: "Repeat until",
    calendarNoRepeat: "Does not repeat",
    calendarDaily: "Daily",
    calendarWeekly: "Weekly",
    calendarMonthly: "Monthly",
    calendarYearly: "Yearly",
    calendarDeleteEvent: "Delete event",
    calendarDeleteConfirmation: "Delete this event?",
    calendarInvalidTime: "The end time must be after the start time.",
    calendarToday: "Today",
    calendarPreviousMonth: "Previous month",
    calendarNextMonth: "Next month",
    graph: "Graph",
    statistics: "Statistics",
    budget: "Budget",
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
    backlinks: "Backlinks",
    noConnections: "No linked notes yet",
    history: "History",
    noHistory: "No previous versions",
    restore: "Restore",
    close: "Close",
    loading: "Loading...",
    taskDueDate: "Due date",
    taskPriority: "Priority",
    taskAssignee: "Assignee",
    priorityLow: "Low",
    priorityMedium: "Medium",
    priorityHigh: "High",
    searchAll: "All",
    searchTitle: "Title",
    searchContent: "Content",
    searchFolder: "Folder",
    commandPlaceholder: "Search actions and notes...",
    workspaceConflictTitle: "This workspace changed in another tab",
    workspaceConflictCopy: "Reload the latest version or download a backup of the current view.",
    updated: "Updated",
    newProject: "New project",
    overview: "Project overview",
    team: "Team",
    addPerson: "Add a person",
      memberName: "Name",
      memberRole: "Role",
      salaryAmount: "Salary",
      salaryFrequency: "Salary frequency",
      bonusAmount: "Planned bonus",
      bonusMonth: "Bonus payout month",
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
    financeCommandButton: "Add financial command",
    financeCommandType: "Command type",
    financeCommandLabel: "Description",
    financeCommandSubmit: "Insert command",
    financeSyntax: "amount [monthly/annual/one-time] label",
    financeInvestment: "Add an investment",
    financeInvestmentSyntax: "amount months name · montant mois nom",
    financeLiability: "Add a liability",
    financeLiabilitySyntax: "balance monthly payment name · solde mensualité nom",
    financeProjectHint: "Link this note to a project, or convert it into one first.",
    investmentCommandButton: "Add investment from note",
    investmentCreateProject: "Create a project from this note",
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
    collapseNavigation: "Collapse sidebar",
    expandNavigation: "Expand sidebar",
    collapsePageNavigation: "Compact navigation to icons",
    expandPageNavigation: "Show navigation labels",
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
    statisticsOpenGraph: "Open graph",
    statisticsNoFolders: "No folders yet",
    statisticsNoteSingular: "note",
    statisticsLinkSingular: "link",
    statisticsLinks: "links",
    budgetEyebrow: "WORKSPACE CASH FLOW",
    budgetSubtitle: "A forecast of planned income and spending across your projects.",
    budgetRevenue: "Projected revenue",
    budgetSpending: "Projected spending",
    budgetNet: "Net forecast",
    budgetProjects: "Projects with budgets",
    budgetMonthly: "Monthly cash flow",
    budgetMonthlyNote: "One-time amounts appear in month 1; asset purchases appear in their start month. Amortization is shown separately. The cumulative line starts with opening treasury.",
    budgetFilterCategory: "Category",
    budgetFilterFolder: "Folder or subfolder",
    budgetFilterNote: "Source note",
    budgetAllFolders: "All folders",
    budgetAllNotes: "All notes",
    budgetTaxMode: "Tax display",
    budgetTaxRate: "VAT rate (%)",
    budgetTaxBasis: "Amount entered as",
    budgetHt: "HT",
    budgetTtc: "TTC",
    budgetTaxNote: "TTC estimates apply the configured rate to revenue, expenses, and assets; payroll and debt are unchanged.",
    budgetHorizon: "Forecast period",
    budgetUnit: "Unit",
    budgetGranularity: "Chart interval",
    budgetDailyOption: "Daily",
    budgetMonthsUnit: "Months",
    budgetYears: "Years",
    budgetDaily: "Daily cash flow",
    budgetDailyNote: "Recurring amounts are spread evenly over each calendar month; one-time items appear on the first forecast day.",
    budgetFlowAxis: "Cash flow per period",
    budgetChartHoverHint: "Hover over or focus a period to inspect its values.",
    budgetCumulativeNet: "Cumulative net",
    budgetRevenueSeries: "Revenue",
    budgetSpendingSeries: "Spending",
    budgetAmortization: "Amortization",
    budgetByProject: "Budget by project",
    budgetNoProjects: "Create a project and add budget lines to see your forecast.",
    budgetNoBudget: "No budget lines yet",
      budgetFilterProject: "All projects",
      budgetFilterType: "All categories",
      budgetRegister: "Financial register",
      budgetPayroll: "Payroll",
      budgetOpeningBalance: "Opening treasury",
      budgetClosingBalance: "Projected closing treasury",
      budgetTreasuryNote: "Opening cash plus forecast movements for the selected period and filters.",
      budgetBonus: "Bonus",
      budgetAssets: "Assets",
      budgetLiabilities: "Liabilities",
      budgetNetAssets: "Net assets",
      budgetDebtPayment: "Monthly payment",
      budgetDebtRate: "Annual rate (%)",
      budgetAddDebt: "Add liability",
      budgetEditDebt: "Update liability",
      budgetDebtName: "Liability name",
      budgetDebtBalance: "Outstanding balance",
      budgetLinkNote: "Linked note (optional)",
      budgetNoRows: "No financial items match these filters.",
      budgetOpenSource: "Open source note",
      budgetRevenueCategory: "Income",
      budgetExpenseCategory: "Expense",
      budgetSalaryCategory: "Salary",
      budgetAssetCategory: "Asset",
      budgetLiabilityCategory: "Liability",
      budgetBonusCategory: "Bonus",
    initialInvestment: "Initial investment",
    investmentLabel: "Asset or investment name",
    investmentAmount: "Initial amount",
    usefulLife: "Useful life (months)",
    investmentStart: "Start month",
    addInvestment: "Add investment",
    investments: "Investments",
    investmentProject: "Project",
    monthlyAmortization: "Monthly amortization",
    remainingValue: "Remaining value",
    amortizedValue: "Amortized",
    investmentTotal: "Capital invested",
    noInvestments: "No investments added yet",
    investmentNote: "Straight-line amortization starts in the selected month; the chart separates depreciation from operating expenses.",
    removeInvestment: "Remove investment",
    folderDirection: "Folder link direction",
    towardRoot: "Toward root",
    towardNotes: "Toward notes",
    graphDescription: "Connected notes graph",
    projectLead: "Project lead",
    contributor: "Contributor",
    word: "words",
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
    backupWorkspace: "Download workspace backup",
    restoreWorkspace: "Restore workspace backup",
    confirmRestoreWorkspace: "Restore this backup? It replaces all notes and settings in the current workspace.",
    backupError: "Could not create or restore the workspace backup.",
    exportNote: "Export note",
    exportMarkdown: "Markdown (.md)",
    exportHtml: "HTML (.html)",
    exportPdf: "PDF (print)",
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
    calendar: "Calendrier",
    scheduledDate: "Date",
    calendarEyebrow: "VOS DATES, EN CONTEXTE",
    calendarSubtitle: "Retrouvez vos notes datées au fil du mois.",
    calendarAgenda: "Agenda",
    calendarEmpty: "Rien de prévu. Ajoutez un événement ou datez une note.",
    calendarNoNotes: "Rien de prévu pour cette journée.",
    calendarNewNote: "Nouvelle note pour cette journée",
    calendarNewEvent: "Nouvel événement",
    calendarEditEvent: "Modifier l’événement",
    calendarSaveEvent: "Enregistrer l’événement",
    calendarEventTitle: "Titre de l’événement",
    calendarEventDate: "Date",
    calendarEventStartDate: "Date de début",
    calendarEventEndDate: "Date de fin",
    calendarEventStart: "Début",
    calendarEventEnd: "Fin",
    calendarEventTimeZone: "Fuseau horaire",
    calendarEventRecurrence: "Répétition",
    calendarEventUntil: "Répéter jusqu’au",
    calendarNoRepeat: "Ne se répète pas",
    calendarDaily: "Chaque jour",
    calendarWeekly: "Chaque semaine",
    calendarMonthly: "Chaque mois",
    calendarYearly: "Chaque année",
    calendarDeleteEvent: "Supprimer l’événement",
    calendarDeleteConfirmation: "Supprimer cet événement ?",
    calendarInvalidTime: "L’heure de fin doit être après l’heure de début.",
    calendarToday: "Aujourd’hui",
    calendarPreviousMonth: "Mois précédent",
    calendarNextMonth: "Mois suivant",
    graph: "Graphe",
    statistics: "Statistiques",
    budget: "Budget",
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
    backlinks: "Liens entrants",
    noConnections: "Aucune note liée pour le moment",
    history: "Historique",
    noHistory: "Aucune version précédente",
    restore: "Restaurer",
    close: "Fermer",
    loading: "Chargement...",
    taskDueDate: "Échéance",
    taskPriority: "Priorité",
    taskAssignee: "Responsable",
    priorityLow: "Basse",
    priorityMedium: "Moyenne",
    priorityHigh: "Haute",
    searchAll: "Tout",
    searchTitle: "Titre",
    searchContent: "Contenu",
    searchFolder: "Dossier",
    commandPlaceholder: "Rechercher une action ou une note...",
    workspaceConflictTitle: "Cet espace a changé dans un autre onglet",
    workspaceConflictCopy: "Rechargez la dernière version ou téléchargez une sauvegarde de la vue actuelle.",
    updated: "Modifié",
    newProject: "Nouveau projet",
    overview: "Vue du projet",
    team: "Équipe",
    addPerson: "Ajouter une personne",
      memberName: "Nom",
      memberRole: "Rôle",
      salaryAmount: "Salaire",
      salaryFrequency: "Période du salaire",
      bonusAmount: "Montant de la prime",
      bonusMonth: "Mois de versement",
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
    financeCommandButton: "Ajouter une commande financière",
    financeCommandType: "Type de commande",
    financeCommandLabel: "Libellé",
    financeCommandSubmit: "Insérer la commande",
    financeSyntax: "montant [mensuel/annuel/ponctuel] libellé",
    financeInvestment: "Ajouter un investissement",
    financeInvestmentSyntax: "montant mois nom · amount months name",
    financeLiability: "Ajouter une dette",
    financeLiabilitySyntax: "solde mensualité nom · balance monthly payment name",
    financeProjectHint: "Liez cette note à un projet ou convertissez-la d’abord en projet.",
    investmentCommandButton: "Ajouter un investissement depuis cette note",
    investmentCreateProject: "Créer un projet depuis cette note",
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
    collapseNavigation: "Réduire le menu",
    expandNavigation: "Développer le menu",
    collapsePageNavigation: "Réduire aux icônes",
    expandPageNavigation: "Afficher les libellés de navigation",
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
    statisticsOpenGraph: "Ouvrir le graphe",
    statisticsNoFolders: "Aucun dossier",
    statisticsNoteSingular: "note",
    statisticsLinkSingular: "lien",
    statisticsLinks: "liens",
    budgetEyebrow: "FLUX DE TRÉSORERIE DE L’ESPACE",
    budgetSubtitle: "Prévision des revenus et dépenses de vos projets.",
    budgetRevenue: "Revenus prévus",
    budgetSpending: "Dépenses prévues",
    budgetNet: "Prévision nette",
    budgetProjects: "Projets budgétés",
    budgetMonthly: "Flux mensuel",
    budgetMonthlyNote: "Les montants ponctuels sont comptés au premier mois; les achats d’actifs au mois choisi. L’amortissement est affiché à part. La courbe cumulée part de la trésorerie initiale.",
    budgetFilterCategory: "Catégorie",
    budgetFilterFolder: "Dossier ou sous-dossier",
    budgetFilterNote: "Note source",
    budgetAllFolders: "Tous les dossiers",
    budgetAllNotes: "Toutes les notes",
    budgetTaxMode: "Affichage TVA",
    budgetTaxRate: "Taux de TVA (%)",
    budgetTaxBasis: "Montant saisi en",
    budgetHt: "HT",
    budgetTtc: "TTC",
    budgetTaxNote: "Le TTC estimé applique le taux choisi aux revenus, dépenses et actifs; salaires et dettes restent inchangés.",
    budgetHorizon: "Période de prévision",
    budgetUnit: "Unité",
    budgetGranularity: "Détail du graphique",
    budgetDailyOption: "Par jour",
    budgetMonthsUnit: "Mois",
    budgetYears: "Années",
    budgetDaily: "Flux quotidien",
    budgetDailyNote: "Les montants récurrents sont répartis sur les jours du mois; les éléments ponctuels sont comptés le premier jour de la période.",
    budgetFlowAxis: "Flux par période",
    budgetChartHoverHint: "Survolez une période ou placez-y le focus pour voir ses valeurs.",
    budgetCumulativeNet: "Net cumulé",
    budgetRevenueSeries: "Revenus",
    budgetSpendingSeries: "Dépenses",
    budgetAmortization: "Amortissement",
    budgetByProject: "Budget par projet",
    budgetNoProjects: "Créez un projet et ajoutez des lignes budgétaires pour afficher vos prévisions.",
    budgetNoBudget: "Aucune ligne budgétaire pour le moment",
      budgetFilterProject: "Tous les projets",
      budgetFilterType: "Toutes les catégories",
      budgetRegister: "Registre financier",
      budgetPayroll: "Salaires",
      budgetOpeningBalance: "Trésorerie de départ",
      budgetClosingBalance: "Trésorerie prévue en fin de période",
      budgetTreasuryNote: "Solde de départ plus les flux prévus sur la période et selon les filtres choisis.",
      budgetBonus: "Prime",
      budgetAssets: "Actifs",
      budgetLiabilities: "Passifs et dettes",
      budgetNetAssets: "Actif net",
      budgetDebtPayment: "Mensualité",
      budgetDebtRate: "Taux annuel (%)",
      budgetAddDebt: "Ajouter une dette",
      budgetEditDebt: "Modifier la dette",
      budgetDebtName: "Nom de la dette",
      budgetDebtBalance: "Solde restant dû",
      budgetLinkNote: "Note liée (facultatif)",
      budgetNoRows: "Aucune donnée financière ne correspond à ces filtres.",
      budgetOpenSource: "Ouvrir la note source",
      budgetRevenueCategory: "Revenu",
      budgetExpenseCategory: "Dépense",
      budgetSalaryCategory: "Salaire",
      budgetAssetCategory: "Actif",
      budgetLiabilityCategory: "Passif",
      budgetBonusCategory: "Prime",
    initialInvestment: "Investissement initial",
    investmentLabel: "Nom de l’actif ou de l’investissement",
    investmentAmount: "Montant initial",
    usefulLife: "Durée d’utilité (mois)",
    investmentStart: "Mois de départ",
    addInvestment: "Ajouter l’investissement",
    investments: "Investissements",
    investmentProject: "Projet",
    monthlyAmortization: "Amortissement mensuel",
    remainingValue: "Valeur restante",
    amortizedValue: "Amorti",
    investmentTotal: "Capital investi",
    noInvestments: "Aucun investissement pour le moment",
    investmentNote: "L’amortissement linéaire commence au mois choisi; le graphique distingue l’amortissement des dépenses courantes.",
    removeInvestment: "Supprimer l’investissement",
    folderDirection: "Sens des liens de dossier",
    towardRoot: "Vers la racine",
    towardNotes: "Vers les notes",
    graphDescription: "Graphe des notes reliées",
    projectLead: "Responsable du projet",
    contributor: "Contributeur",
    word: "mots",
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
    backupWorkspace: "Télécharger une sauvegarde de l’espace",
    restoreWorkspace: "Restaurer une sauvegarde",
    confirmRestoreWorkspace: "Restaurer cette sauvegarde ? Elle remplacera toutes les notes et réglages de l’espace actuel.",
    backupError: "Impossible de créer ou restaurer la sauvegarde de l’espace.",
    exportNote: "Exporter la note",
    exportMarkdown: "Markdown (.md)",
    exportHtml: "HTML (.html)",
    exportPdf: "PDF (imprimer)",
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

function notePreviewMarkdown(noteId: string, content: string, notes: Note[], folders: string[], projects: Project[], locale: Locale, currency: string) {
  const investmentByLine = new Map(noteFinanceInvestments(noteId, content).map((investment) => [
    Number(investment.id.split(":").pop()), investment,
  ]));
  const entryByLine = new Map(noteFinanceEntries(noteId, content).map((entry) => [
    Number(entry.id.split(":").pop()), entry,
  ]));
  const liabilityByLine = new Map(noteFinanceLiabilities(noteId, content).map((liability) => [
    Number(liability.id.split(":").pop()), liability,
  ]));
  const money = new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", { style: "currency", currency });
  const previewContent = content.split("\n").map((line, index) => {
    const investment = investmentByLine.get(index);
    if (investment) {
      const project = investment.projectName
        ? projects.find((candidate) => candidate.id === investment.projectName || candidate.name.toLocaleLowerCase() === investment.projectName?.toLocaleLowerCase())
        : projects.find((candidate) => projectNoteIds(candidate).includes(noteId));
      const elapsedMonths = monthOffset(investment.startMonth, monthKeyOffset(0));
      const amortizedMonths = Math.max(0, Math.min(investment.usefulLifeMonths, elapsedMonths + 1));
      const remainingValue = investment.amount - investment.amount / investment.usefulLifeMonths * amortizedMonths;
      const [year, month] = investment.startMonth.split("-").map(Number);
      const startLabel = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "short", year: "numeric" })
        .format(new Date(year, month - 1, 1));
      const projectLabel = project
        ? ` · ${locale === "fr" ? "Projet" : "Project"} ${project.name}`
        : "";
      return locale === "fr"
        ? `> **Investissement initial · ${investment.label}** · ${money.format(investment.amount)} · ${money.format(investment.amount / investment.usefulLifeMonths)} / mois · ${investment.usefulLifeMonths} mois · valeur restante ${money.format(remainingValue)} · départ ${startLabel}${projectLabel}`
        : `> **Initial investment · ${investment.label}** · ${money.format(investment.amount)} · ${money.format(investment.amount / investment.usefulLifeMonths)} / month · ${investment.usefulLifeMonths} months · ${money.format(remainingValue)} remaining · starting ${startLabel}${projectLabel}`;
    }
    const entry = entryByLine.get(index);
    if (entry) {
      const label = entry.kind === "revenue"
        ? locale === "fr" ? "Revenu" : "Revenue"
        : locale === "fr" ? "Dépense" : "Expense";
      const frequency = entry.frequency === "monthly"
        ? locale === "fr" ? "Mensuel" : "Monthly"
        : entry.frequency === "annual"
          ? locale === "fr" ? "Annuel" : "Annual"
          : locale === "fr" ? "Ponctuel" : "One-time";
      return `> **${label} · ${entry.label}** · ${money.format(entry.amount)} · ${frequency}`;
    }
    const liability = liabilityByLine.get(index);
    if (liability) {
      const rate = liability.annualRate === undefined ? "" : ` · ${liability.annualRate}%`;
      return locale === "fr"
        ? `> **Dette · ${liability.label}** · solde ${money.format(liability.balance)} · mensualité ${money.format(liability.monthlyPayment)}${rate}`
        : `> **Debt · ${liability.label}** · balance ${money.format(liability.balance)} · monthly payment ${money.format(liability.monthlyPayment)}${rate}`;
    }
    return line;
  }).join("\n");
  const markdown = previewContent.replace(/\[\[([^\]]+)\]\]/g, (_match, reference: string) => {
    const note = resolveNoteLink(reference, notes);
    const alias = reference.split("|")[1]?.trim();
    if (!note) {
      const folder = resolveFolderLink(reference, folders);
      if (!folder) return alias || reference.split("#")[0];
      return `[${alias || folder.split("/").pop() || folder}](https://crossvia.local/folder/${encodeURIComponent(folder)})`;
    }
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

function markdownImageWidth(title?: string) {
  const width = title?.match(/(?:^|\s)crossvia-width=(\d{1,3})%?(?=\s|$)/)?.[1];
  return width ? Math.max(25, Math.min(100, Number(width))) : 100;
}

function resizeMarkdownImage(content: string, source: string, width: number) {
  return content.replace(/!\[([^\]]*)\]\((<[^>]+>|[^\s)]+)(?:\s+"([^"]*)")?\)/g, (match, alt: string, destination: string, title?: string) => {
    const normalizedSource = destination.startsWith("<") && destination.endsWith(">")
      ? destination.slice(1, -1)
      : destination;
    if (normalizedSource !== source) return match;
    const titleParts = (title ?? "").split(/\s+/).filter(Boolean).filter((part) => !/^crossvia-width=\d{1,3}%?$/.test(part));
    titleParts.push(`crossvia-width=${width}`);
    return `![${alt}](${destination} "${titleParts.join(" ")}")`;
  });
}

function noteFinanceEntries(noteId: string, content: string): ParsedEntry[] {
  return content.split("\n").flatMap((line, index) => {
    const legacyMatch = line.match(/^\s*\/(expense|depense|dépense|revenue|revenu)\s+(.+?)\s*\|\s*([^|]+?)(?:\s*\|\s*([^|]+?))?\s*$/i);
    const simpleMatch = line.match(/^\s*\/(expense|depense|dépense|revenue|revenu)\s+([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))(?:\s+(monthly|mensuel|mensuelle|annual|annuel|annuelle|yearly|one-time|one\s+time|once|ponctuel|ponctuelle|unique))?\s+(.+?)(?:\s*\|\s*([^|]+?))?\s*$/i);
    const labelFirstMatch = line.match(/^\s*\/(expense|depense|dépense|revenue|revenu)\s+(.+?)\s+([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))(?:\s+(monthly|mensuel|mensuelle|annual|annuel|annuelle|yearly|one-time|one\s+time|once|ponctuel|ponctuelle|unique))?(?:\s*\|\s*([^|]+?))?(?:\s*\|\s*([^|]+?))?\s*$/i);
    if (!legacyMatch && !simpleMatch && !labelFirstMatch) return [];
    const label = (simpleMatch ? simpleMatch[4] : labelFirstMatch?.[2] ?? legacyMatch?.[2] ?? "").trim();
    const amount = parseFinanceAmount(simpleMatch ? simpleMatch[2] : labelFirstMatch?.[3] ?? legacyMatch?.[3] ?? "");
    if (!label || !Number.isFinite(amount) || amount <= 0) return [];

    const frequencyText = simpleMatch?.[3] ?? labelFirstMatch?.[4] ?? legacyMatch?.[4] ?? "one-time";
    const frequency = parseFinanceFrequency(frequencyText)
      ?? (labelFirstMatch && !labelFirstMatch[4] ? "one-time" : null);
    if (!frequency) return [];

    return [{
      id: `note-entry:${noteId}:${index}`,
      label,
      amount,
      kind: ["revenue", "revenu"].includes((simpleMatch?.[1] ?? labelFirstMatch?.[1] ?? legacyMatch?.[1] ?? "").toLocaleLowerCase()) ? "revenue" as const : "expense" as const,
      frequency,
      sourceNoteId: noteId,
      ...((simpleMatch?.[5] ?? labelFirstMatch?.[5] ?? labelFirstMatch?.[6])?.trim()
        ? { projectName: (simpleMatch?.[5] ?? labelFirstMatch?.[5] ?? labelFirstMatch?.[6])!.trim() }
        : {}),
    }];
  });
}

function noteFinanceInvestments(noteId: string, content: string): Investment[] {
  return content.split("\n").flatMap((line, index) => {
    const legacyMatch = line.match(/^\s*\/(investment|investissement)\s+([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*(\d+)(?:\s*\|\s*([^|]+?))?(?:\s*\|\s*([^|]+?))?\s*$/i);
    const simpleMatch = line.match(/^\s*\/(investment|investissement)\s+([^\s|]+)\s+(\d+)\s+(.+?)\s*$/i);
    if (!legacyMatch && !simpleMatch) return [];
    const label = (simpleMatch ? simpleMatch[4] : legacyMatch?.[2] ?? "").trim();
    const amount = parseFinanceAmount(simpleMatch ? simpleMatch[2] : legacyMatch?.[3] ?? "");
    const usefulLifeMonths = Number(simpleMatch ? simpleMatch[3] : legacyMatch?.[4]);
    const possibleStartMonth = simpleMatch ? "" : legacyMatch?.[5]?.trim() ?? "";
    const hasStartMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(possibleStartMonth);
    const startMonth = hasStartMonth ? possibleStartMonth : monthKeyOffset(0);
    const projectName = simpleMatch ? "" : (legacyMatch?.[6] ?? (possibleStartMonth && !hasStartMonth ? possibleStartMonth : "")).trim();
    if (!label || !Number.isFinite(amount) || amount <= 0 || !Number.isInteger(usefulLifeMonths) || usefulLifeMonths < 1) return [];
    return [{
      id: `note-investment:${noteId}:${index}`,
      label,
      amount,
      usefulLifeMonths,
      startMonth,
      sourceNoteId: noteId,
      ...(projectName ? { projectName } : {}),
    }];
  });
}

function noteFinanceLiabilities(noteId: string, content: string): ParsedLiability[] {
  return content.split("\n").flatMap((line, index) => {
    const legacyMatch = line.match(/^\s*\/(debt|dette)\s+([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)(?:\s*\|\s*([^|]+?))?(?:\s*\|\s*(.+?))?\s*$/i);
    const simpleMatch = line.match(/^\s*\/(debt|dette)\s+([^\s|]+)\s+([^\s|]+)\s+(.+?)\s*$/i);
    if (!legacyMatch && !simpleMatch) return [];
    const label = (simpleMatch ? simpleMatch[4] : legacyMatch?.[2] ?? "").trim();
    const balance = parseFinanceAmount(simpleMatch ? simpleMatch[2] : legacyMatch?.[3] ?? "");
    const monthlyPayment = parseFinanceAmount(simpleMatch ? simpleMatch[3] : legacyMatch?.[4] ?? "");
    const annualRate = !simpleMatch && legacyMatch?.[5]?.trim() ? parseFinanceAmount(legacyMatch[5]) : undefined;
    if (!label || !Number.isFinite(balance) || balance <= 0
      || !Number.isFinite(monthlyPayment) || monthlyPayment < 0
      || (annualRate !== undefined && (!Number.isFinite(annualRate) || annualRate < 0))) return [];
    return [{
      id: `note-liability:${noteId}:${index}`,
      label,
      balance,
      monthlyPayment,
      ...(annualRate === undefined ? {} : { annualRate }),
      sourceNoteId: noteId,
      ...(!simpleMatch && legacyMatch?.[6]?.trim() ? { projectName: legacyMatch[6].trim() } : {}),
    }];
  });
}

function syncProjectNoteFinance(project: Project, noteId: string, content: string): Project {
  return {
    ...project,
    entries: [
      ...project.entries.filter((entry) => entry.sourceNoteId !== noteId),
      ...noteFinanceEntries(noteId, content)
        .filter((entry) => !entry.projectName
          || entry.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase()
          || entry.projectName === project.id)
        .map((entry) => {
          const projectEntry = { ...entry };
          delete projectEntry.projectName;
          return projectEntry;
        }),
    ],
    investments: [
      ...(project.investments ?? []).filter((investment) => investment.sourceNoteId !== noteId),
      ...noteFinanceInvestments(noteId, content).filter((investment) =>
        !investment.projectName
        || investment.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase()
        || investment.projectName === project.id,
      ).map((investment) => investment.projectName ? { ...investment, projectName: project.id } : investment),
    ],
    liabilities: [
      ...(project.liabilities ?? []).filter((liability) => liability.sourceNoteId !== noteId),
      ...noteFinanceLiabilities(noteId, content).filter((liability) =>
        !liability.projectName
        || liability.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase()
        || liability.projectName === project.id,
      ).map((liability) => ({
        id: liability.id,
        label: liability.label,
        balance: liability.balance,
        monthlyPayment: liability.monthlyPayment,
        ...(liability.annualRate === undefined ? {} : { annualRate: liability.annualRate }),
        sourceNoteId: liability.sourceNoteId,
      })),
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

function localIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const browserTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const supportedTimeZones = Intl as typeof Intl & { supportedValuesOf?: (key: "timeZone") => string[] };
const calendarTimeZones = Array.from(new Set([
  browserTimeZone,
  "UTC",
  ...(supportedTimeZones.supportedValuesOf?.("timeZone") ?? ["UTC", "America/New_York", "Europe/London", "Europe/Paris", "Asia/Tokyo"]),
])).sort((left, right) => left.localeCompare(right));

function newCalendarEventDraft(date: string): CalendarEventDraft {
  return {
    title: "",
    date,
    endDate: date,
    startTime: "09:00",
    endTime: "10:00",
    timeZone: browserTimeZone,
    recurrence: "none",
    recurrenceUntil: "",
  };
}

function calendarEventOccursOn(event: CalendarEvent, date: string) {
  if (event.recurrence === "none" && event.endDate) {
    return date >= event.date && date <= event.endDate;
  }
  if (date < event.date || (event.recurrenceUntil && date > event.recurrenceUntil)) return false;
  if (event.recurrence === "none") return date === event.date;
  const eventStart = new Date(`${event.date}T00:00:00Z`);
  const occurrence = new Date(`${date}T00:00:00Z`);
  const dayDifference = (occurrence.getTime() - eventStart.getTime()) / 86400000;
  if (event.recurrence === "daily") return true;
  if (event.recurrence === "weekly") return dayDifference % 7 === 0;
  if (event.recurrence === "monthly") {
    return occurrence.getUTCDate() === eventStart.getUTCDate();
  }
  return occurrence.getUTCMonth() === eventStart.getUTCMonth()
    && occurrence.getUTCDate() === eventStart.getUTCDate();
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
      return saved === "notes" || saved === "projects" || saved === "calendar" || saved === "graph" || saved === "statistics" || saved === "budget" ? saved : "notes";
    } catch {
      return "notes";
    }
  });
  const [calendarDate, setCalendarDate] = useState(() => localIsoDate(new Date()));
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [calendarEventFormOpen, setCalendarEventFormOpen] = useState(false);
  const [editingCalendarEventId, setEditingCalendarEventId] = useState("");
  const [calendarEventError, setCalendarEventError] = useState("");
  const [calendarEventDraft, setCalendarEventDraft] = useState<CalendarEventDraft>(() => newCalendarEventDraft(localIsoDate(new Date())));
  const [markdownPaneView, setMarkdownPaneView] = useState<"preview" | "graph">("preview");
  const [selectedNoteId, setSelectedNoteId] = useState("welcome");
  const [selectedProjectId, setSelectedProjectId] = useState(() => {
    try {
      return window.localStorage.getItem("crossvia-project") ?? "studio-launch";
    } catch {
      return "studio-launch";
    }
  });
  const [loaded, setLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "pending" | "error">(
    "saved",
  );
  const [workspaceConflict, setWorkspaceConflict] = useState(false);
  const [noteConflict, setNoteConflict] = useState<string>("");
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [searchScope, setSearchScope] = useState<"all" | "title" | "content" | "folder">("all");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [taskPriority, setTaskPriority] = useState<"low" | "medium" | "high">("medium");
  const [taskAssignee, setTaskAssignee] = useState("");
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
  const deferredQuery = useDeferredValue(query);
  const [budgetProjectFilter, setBudgetProjectFilter] = useState("all");
  const [budgetCategoryFilter, setBudgetCategoryFilter] = useState("all");
  const [budgetTaxMode, setBudgetTaxMode] = useState<BudgetTaxMode>("ht");
  const [budgetFolderFilter, setBudgetFolderFilter] = useState("all");
  const [budgetNoteFilter, setBudgetNoteFilter] = useState("all");
  const [budgetHorizon, setBudgetHorizon] = useState(12);
  const [budgetHorizonUnit, setBudgetHorizonUnit] = useState<BudgetHorizonUnit>("month");
  const [budgetGranularity, setBudgetGranularity] = useState<BudgetGranularity>("month");
  const [budgetHoveredIndex, setBudgetHoveredIndex] = useState<number | null>(null);
  const [editingLiabilityId, setEditingLiabilityId] = useState("");
  const [liabilityDraft, setLiabilityDraft] = useState({
    projectId: "",
    label: "",
    balance: "",
    monthlyPayment: "",
    annualRate: "",
    linkedNoteId: "",
  });
    const [editingNoteId, setEditingNoteId] = useState("");
    const [noteTitleDraft, setNoteTitleDraft] = useState("");
    const [dragOverFolder, setDragOverFolder] = useState<string | null>(null);
  const [attachmentDropActive, setAttachmentDropActive] = useState(false);
  const [attachmentMessage, setAttachmentMessage] = useState("");
  const [selectedMarkdownImage, setSelectedMarkdownImage] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [pageNavigationCompact, setPageNavigationCompact] = useState(true);
    useEffect(() => {
      const resetSidebarOnMobile = () => {
        if (window.matchMedia("(max-width: 620px)").matches) setSidebarCollapsed(false);
      };
      resetSidebarOnMobile();
      window.addEventListener("resize", resetSidebarOnMobile);
      return () => window.removeEventListener("resize", resetSidebarOnMobile);
    }, []);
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
  const backupInput = useRef<HTMLInputElement>(null);
  const markdownInput = useRef<HTMLTextAreaElement>(null);
  const markdownOutputPane = useRef<HTMLElement>(null);
  const workspaceRevisionRef = useRef(0);
  const [completion, setCompletion] = useState<CompletionState | null>(null);
  const [noteFinanceFormOpen, setNoteFinanceFormOpen] = useState(false);
  const [noteFinanceDraft, setNoteFinanceDraft] = useState(() => ({
    kind: "revenue" as NoteFinanceKind,
    projectId: "",
    label: "",
    amount: "",
    amountBasis: "ht" as BudgetTaxMode,
    frequency: "monthly" as NonNullable<Entry["frequency"]>,
    usefulLifeMonths: "36",
    startMonth: monthKeyOffset(0),
    monthlyPayment: "",
    annualRate: "",
  }));
  const [personDraft, setPersonDraft] = useState("");
  const [entryDraft, setEntryDraft] = useState({
    label: "",
    amount: "",
    kind: "expense" as Entry["kind"],
    frequency: "one-time" as NonNullable<Entry["frequency"]>,
  });
  const [investmentDraft, setInvestmentDraft] = useState(() => ({
    projectId: "",
    label: "",
    amount: "",
    usefulLifeMonths: "36",
    startMonth: monthKeyOffset(0),
  }));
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
    bonusAmount: "",
    bonusMonth: "",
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
  const noteTaggedPeople = selectedNote
    ? taggedPeopleInContent(selectedNote.content, workspace.projects)
    : [];
  const noteInvestmentNeedsProject = selectedNote
    ? noteFinanceInvestments(selectedNote.id, selectedNote.content).some((investment) =>
        !workspace.projects.some((project) => investment.projectName
          ? investment.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase() || investment.projectName === project.id
          : projectNoteIds(project).includes(selectedNote.id)),
      )
    : false;
  const completionItems: CompletionItem[] = completion
    ? (completion.kind === "finance"
        ? [
            { id: "expense-en", label: `${t.financeExpense} · /expense`, detail: t.financeSyntax, value: "/expense ", search: "expense" },
            { id: "expense-fr", label: `${t.financeExpense} · /depense`, detail: t.financeSyntax, value: "/depense ", search: "depense dépense" },
            { id: "revenue-en", label: `${t.financeRevenue} · /revenue`, detail: t.financeSyntax, value: "/revenue ", search: "revenue" },
            { id: "revenue-fr", label: `${t.financeRevenue} · /revenu`, detail: t.financeSyntax, value: "/revenu ", search: "revenu" },
            { id: "investment-en", label: `${t.financeInvestment} · /investment`, detail: t.financeInvestmentSyntax, value: "/investment ", search: "investment" },
            { id: "investment-fr", label: `${t.financeInvestment} · /investissement`, detail: t.financeInvestmentSyntax, value: "/investissement ", search: "investissement" },
            { id: "debt-en", label: `${t.financeLiability} · /debt`, detail: t.financeLiabilitySyntax, value: "/debt ", search: "debt liability" },
            { id: "debt-fr", label: `${t.financeLiability} · /dette`, detail: t.financeLiabilitySyntax, value: "/dette ", search: "dette passif" },
          ]
        : completion.kind === "person"
        ? Array.from(new Set(workspace.projects.flatMap((project) => project.members)))
            .map((name) => ({
              id: name,
              label: name,
              detail: workspace.projects.find((project) => project.members.includes(name))?.name ?? "",
              value: `@${name} `,
            }))
        : [
            ...workspace.notes
            .filter((note) => note.id !== selectedNote?.id)
            .map((note) => ({
              id: note.id,
              label: note.title,
              detail: note.filePath ?? note.folder,
              value: `[[${note.filePath ?? note.title}]]`,
            })),
            ...folderPaths.map((folder) => ({
              id: `folder:${folder}`,
              label: folder.split("/").pop() ?? folder,
              detail: `${t.folderName}: ${folder}`,
              value: `[[folder:${folder}]]`,
              kind: "folder" as const,
            })),
          ])
        .filter((item) => `${item.label} ${item.detail} ${(item as CompletionItem).search ?? ""}`.toLocaleLowerCase().includes(completion.query.toLocaleLowerCase()))
        .slice(0, 7)
    : [];
  const sidebarNotes = useMemo(() =>
    view === "projects" && selectedProject
      ? workspace.notes.filter((note) => projectNoteIds(selectedProject).includes(note.id))
      : workspace.notes,
  [view, selectedProject, workspace.notes]);
  const calendarWeekStartsMonday = locale === "fr";
  const calendarMonthLength = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
  const calendarLeadingDays = (calendarMonth.getDay() - (calendarWeekStartsMonday ? 1 : 0) + 7) % 7;
  const calendarCells = Array.from(
    { length: Math.ceil((calendarLeadingDays + calendarMonthLength) / 7) * 7 },
    (_value, index) => new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), index - calendarLeadingDays + 1),
  );
  const calendarWeekdays = Array.from({ length: 7 }, (_value, index) =>
    new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { weekday: "short" })
      .format(new Date(2023, 0, index + (calendarWeekStartsMonday ? 2 : 1)))
      .replace(/\.$/, ""),
  );
  const calendarNotesByDate = new Map<string, Note[]>();
  workspace.notes.forEach((note) => {
    if (!note.date) return;
    calendarNotesByDate.set(note.date, [...(calendarNotesByDate.get(note.date) ?? []), note]);
  });
  const calendarEventsByDate = new Map<string, CalendarEvent[]>();
  calendarCells.forEach((day) => {
    const isoDate = localIsoDate(day);
    const events = workspace.events
      .filter((event) => calendarEventOccursOn(event, isoDate))
      .sort((left, right) => left.startTime.localeCompare(right.startTime));
    if (events.length) calendarEventsByDate.set(isoDate, events);
  });
  const selectedCalendarNotes = calendarNotesByDate.get(calendarDate) ?? [];
  const selectedCalendarEvents = workspace.events
    .filter((event) => calendarEventOccursOn(event, calendarDate))
    .sort((left, right) => left.startTime.localeCompare(right.startTime));
  const selectedCalendarLabel = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(`${calendarDate}T12:00:00`));
  const filteredNotes = useMemo(() => {
    const normalizedQuery = deferredQuery.trim().toLocaleLowerCase();
    if (!normalizedQuery) return sidebarNotes;
    return sidebarNotes.filter((note) => {
      const haystack = searchScope === "title"
        ? note.title
        : searchScope === "folder"
          ? note.folder
          : searchScope === "content"
            ? note.content
            : `${note.title} ${note.folder} ${note.content}`;
      return haystack.toLocaleLowerCase().includes(normalizedQuery);
    });
  }, [sidebarNotes, deferredQuery, searchScope]);
  const sidebarFolders = useMemo(() =>
    view === "projects" && selectedProject
      ? Array.from(new Set(sidebarNotes.flatMap((note) => {
          if (isRootFolder(note.folder)) return [];
          const segments = note.folder.split("/");
          return segments.map((_segment, index) => segments.slice(0, index + 1).join("/"));
        }))).sort((left, right) => left.localeCompare(right))
      : folders,
  [view, selectedProject, sidebarNotes, folders]);
  const rootNotes = filteredNotes.filter((note) => isRootFolder(note.folder));
  const formatMoney = (amount: number) =>
    new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
      style: "currency",
      currency: workspace.settings.currency,
    }).format(amount);
  const formatBudgetMonth = (month: string) => {
    const [year, monthNumber] = month.split("-").map(Number);
    return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "short", year: "numeric" })
      .format(new Date(year, monthNumber - 1, 1));
  };
  const openingBalance = Number(workspace.settings.openingBalance ?? 0);
  const vatRate = Number(workspace.settings.vatRate ?? 20);
  const vatMultiplier = 1 + vatRate / 100;
  const budgetNotesInFolder = workspace.notes.filter((note) =>
    budgetFolderFilter === "all"
    || (budgetFolderFilter === "__unfiled__"
      ? isRootFolder(note.folder)
      : note.folder === budgetFolderFilter || note.folder.startsWith(`${budgetFolderFilter}/`)),
  );
  const budgetSourceNoteIds = new Set((budgetNoteFilter === "all"
    ? budgetNotesInFolder
    : budgetNotesInFolder.filter((note) => note.id === budgetNoteFilter)).map((note) => note.id));
  const budgetSourceFilterActive = budgetFolderFilter !== "all" || budgetNoteFilter !== "all";
  const budgetProjectHasSource = (project: Project) => projectNoteIds(project).some((noteId) => budgetSourceNoteIds.has(noteId))
    || project.entries.some((entry) => Boolean(entry.sourceNoteId && budgetSourceNoteIds.has(entry.sourceNoteId)))
    || (project.investments ?? []).some((investment) => Boolean(investment.sourceNoteId && budgetSourceNoteIds.has(investment.sourceNoteId)))
    || (project.liabilities ?? []).some((liability) => Boolean((liability.sourceNoteId ?? liability.linkedNoteId) && budgetSourceNoteIds.has((liability.sourceNoteId ?? liability.linkedNoteId)!)))
    || (project.memberDetails ?? []).some((details) => details.noteIds.some((noteId) => budgetSourceNoteIds.has(noteId)));
  const budgetSourceMatches = (noteId: string | undefined, project: Project) => {
    if (!budgetSourceFilterActive) return true;
    const sourceNoteId = noteId ?? projectNoteIds(project).find((projectNoteId) => budgetSourceNoteIds.has(projectNoteId));
    return sourceNoteId ? budgetSourceNoteIds.has(sourceNoteId) : false;
  };
  const budgetScopeProjects = workspace.projects.filter((project) =>
    (budgetProjectFilter === "all" || project.id === budgetProjectFilter)
    && (!budgetSourceFilterActive || budgetProjectHasSource(project)),
  );
  const budgetDaily = budgetGranularity === "day";
  const budgetHorizonMonths = budgetHorizon * (budgetHorizonUnit === "year" ? 12 : 1);
  const budgetStartDate = new Date();
  budgetStartDate.setHours(0, 0, 0, 0);
  const budgetPeriodStartDate = new Date(budgetStartDate);
  if (!budgetDaily) budgetPeriodStartDate.setDate(1);
  const budgetEndDate = new Date(budgetPeriodStartDate);
  const startDay = budgetPeriodStartDate.getDate();
  budgetEndDate.setDate(1);
  budgetEndDate.setMonth(budgetEndDate.getMonth() + budgetHorizonMonths);
  budgetEndDate.setDate(Math.min(startDay, new Date(budgetEndDate.getFullYear(), budgetEndDate.getMonth() + 1, 0).getDate()));
  const budgetDailyDayCount = Math.max(1, Math.floor((budgetEndDate.getTime() - budgetStartDate.getTime()) / 86400000));
  const budgetForecastLength = budgetDaily ? budgetDailyDayCount : budgetHorizonMonths;
  const budgetForecast = Array.from({ length: budgetForecastLength }, (_period, monthIndex) => {
    const month = {
      label: "",
      revenue: 0,
      spending: 0,
      amortization: 0,
      categories: { revenue: 0, expense: 0, salary: 0, bonus: 0, asset: 0, liability: 0 } as Record<BudgetCategory, number>,
      projectCategories: {} as Record<string, Record<BudgetCategory, number>>,
    };
    const targetDate = new Date(budgetStartDate);
    if (budgetDaily) {
      targetDate.setDate(targetDate.getDate() + monthIndex);
    } else {
      targetDate.setDate(1);
      targetDate.setMonth(targetDate.getMonth() + monthIndex);
    }
    const targetMonth = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, "0")}`;
    const daysInMonth = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0).getDate();
    const recurringAmountDivisor = budgetDaily ? daysInMonth : 1;
    month.label = budgetDaily
      ? new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "numeric", day: "numeric", year: "2-digit" }).format(targetDate)
      : new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { month: "short", year: "2-digit" }).format(targetDate);
    budgetScopeProjects.forEach((project) => {
      const projectCategories = month.projectCategories[project.id]
        ?? (month.projectCategories[project.id] = { revenue: 0, expense: 0, salary: 0, bonus: 0, asset: 0, liability: 0 });
      project.entries.forEach((entry) => {
        if (!budgetSourceMatches(entry.sourceNoteId, project)) return;
        const amount = entry.frequency === "monthly"
          ? entry.amount / recurringAmountDivisor
          : entry.frequency === "annual"
            ? entry.amount / 12 / recurringAmountDivisor
            : monthIndex === 0 ? entry.amount : 0;
        month.categories[entry.kind] += amount;
        projectCategories[entry.kind] += amount;
        if (entry.kind === "revenue") month.revenue += amount;
        else month.spending += amount;
      });
      project.members.forEach((_member, memberIndex) => {
        const details = projectMemberDetails(project, memberIndex);
        const memberNoteId = details.noteIds[0] ?? project.sourceNoteId ?? projectNoteIds(project)[0];
        if (!budgetSourceMatches(memberNoteId, project)) return;
        const amount = normalizedMonthlyAmount(details.salaryAmount, details.salaryFrequency) / recurringAmountDivisor;
        month.spending += amount;
        month.categories.salary += amount;
        projectCategories.salary += amount;
        if (details.bonusAmount > 0 && details.bonusMonth === targetMonth && (!budgetDaily || targetDate.getDate() === 1)) {
          month.spending += details.bonusAmount;
          month.categories.bonus += details.bonusAmount;
          projectCategories.bonus += details.bonusAmount;
        }
      });
      (project.liabilities ?? []).forEach((liability) => {
        if (!budgetSourceMatches(liability.sourceNoteId ?? liability.linkedNoteId, project)) return;
        const amount = liability.monthlyPayment / recurringAmountDivisor;
        month.spending += amount;
        month.categories.liability += amount;
        projectCategories.liability += amount;
      });
      (project.investments ?? []).forEach((investment) => {
        if (!budgetSourceMatches(investment.sourceNoteId, project)) return;
        if (targetMonth === investment.startMonth && (!budgetDaily || targetDate.getDate() === 1)) {
          month.spending += investment.amount;
          month.categories.asset += investment.amount;
          projectCategories.asset += investment.amount;
        }
        const elapsedMonths = monthOffset(investment.startMonth, targetMonth);
        if (elapsedMonths < 0 || elapsedMonths >= investment.usefulLifeMonths) return;
        month.amortization += investment.amount / investment.usefulLifeMonths / recurringAmountDivisor;
      });
    });
    return month;
  });
  const selectedBudgetCategories: BudgetCategory[] = budgetCategoryFilter === "all"
    ? ["revenue", "expense", "salary", "bonus", "asset", "liability"]
    : [budgetCategoryFilter as BudgetCategory];
  const budgetTaxFactor = (category: BudgetCategory) => budgetTaxMode === "ttc"
    && (category === "revenue" || category === "expense" || category === "asset")
    ? vatMultiplier
    : 1;
  const budgetViewForecast = budgetForecast.map((month) => {
    const revenue = selectedBudgetCategories.includes("revenue")
      ? month.categories.revenue * budgetTaxFactor("revenue")
      : 0;
    const spending = selectedBudgetCategories
      .filter((category) => category !== "revenue")
      .reduce((total, category) => total + month.categories[category] * budgetTaxFactor(category), 0);
    return {
      ...month,
      revenue,
      spending,
      amortization: selectedBudgetCategories.includes("asset") ? month.amortization * budgetTaxFactor("asset") : 0,
    };
  });
  const budgetTotals = budgetViewForecast.reduce((totals, month) => ({
    revenue: totals.revenue + month.revenue,
    spending: totals.spending + month.spending,
  }), { revenue: 0, spending: 0 });
  const budgetClosingBalance = openingBalance + budgetTotals.revenue - budgetTotals.spending;
  const investmentRows = budgetScopeProjects.flatMap((project) =>
    (project.investments ?? []).filter((investment) => budgetSourceMatches(investment.sourceNoteId, project)).map((investment) => {
      const monthlyAmount = investment.amount / investment.usefulLifeMonths;
      const elapsedMonths = monthOffset(investment.startMonth, monthKeyOffset(0));
      const amortizedMonths = Math.max(0, Math.min(investment.usefulLifeMonths, elapsedMonths + 1));
      const amortizedAmount = Math.min(investment.amount, monthlyAmount * amortizedMonths);
      return {
        project,
        investment,
        monthlyAmount,
        amortizedAmount,
        remainingValue: investment.amount - amortizedAmount,
      };
    }),
  );
  const budgetRemainingValue = investmentRows.reduce((total, row) => total + row.remainingValue, 0) * budgetTaxFactor("asset");
  const budgetProjects = budgetScopeProjects.map((project) => {
    const revenue = budgetViewForecast.reduce((total, month) => total
      + (selectedBudgetCategories.includes("revenue") ? (month.projectCategories[project.id]?.revenue ?? 0) * budgetTaxFactor("revenue") : 0), 0);
    const spending = budgetViewForecast.reduce((total, month) => total + selectedBudgetCategories
      .filter((category) => category !== "revenue")
      .reduce((categoryTotal, category) => categoryTotal + (month.projectCategories[project.id]?.[category] ?? 0) * budgetTaxFactor(category), 0), 0);
    return { project, revenue, spending, net: revenue - spending };
  }).sort((left, right) => (right.revenue + right.spending) - (left.revenue + left.spending));
  const budgetLiabilityTotal = budgetScopeProjects.reduce((total, project) => total + (project.liabilities ?? [])
    .filter((liability) => budgetSourceMatches(liability.sourceNoteId ?? liability.linkedNoteId, project))
    .reduce((sum, liability) => sum + liability.balance, 0), 0);
  const budgetPayrollTotal = budgetViewForecast.reduce((total, month) => total
    + (selectedBudgetCategories.includes("salary") ? month.categories.salary : 0)
    + (selectedBudgetCategories.includes("bonus") ? month.categories.bonus : 0), 0);
  const budgetRows: { id: string; label: string; category: BudgetCategory; amount: number; detail: string; project: Project; noteId?: string }[] = [
    ...budgetScopeProjects.flatMap((project) => project.entries.map((entry) => ({
      id: entry.id,
      label: entry.label,
      category: entry.kind,
      amount: entry.amount * budgetTaxFactor(entry.kind),
      detail: locale === "fr"
        ? entry.frequency === "monthly" ? "Mensuel" : entry.frequency === "annual" ? "Annuel" : "Ponctuel"
        : entry.frequency === "monthly" ? "Monthly" : entry.frequency === "annual" ? "Annual" : "One-time",
      project,
      noteId: entry.sourceNoteId,
    }))),
    ...budgetScopeProjects.flatMap((project) => project.members.flatMap((member, index) => {
      const details = projectMemberDetails(project, index);
      const noteId = details.noteIds[0] ?? project.sourceNoteId ?? projectNoteIds(project)[0];
      return [
        ...(details.salaryAmount > 0 ? [{
          id: `salary:${project.id}:${index}`,
          label: member,
          category: "salary" as const,
          amount: details.salaryAmount,
          detail: locale === "fr"
            ? details.salaryFrequency === "monthly" ? "Mensuel" : "Annuel"
            : details.salaryFrequency,
          project,
          noteId,
        }] : []),
        ...(details.bonusAmount > 0 && details.bonusMonth ? [{
          id: `bonus:${project.id}:${index}`,
          label: `${member} · ${t.budgetBonus}`,
          category: "bonus" as const,
          amount: details.bonusAmount,
          detail: formatBudgetMonth(details.bonusMonth),
          project,
          noteId,
        }] : []),
      ];
    })),
    ...investmentRows.map(({ project, investment, monthlyAmount, remainingValue }) => ({
      id: investment.id,
      label: investment.label,
      category: "asset" as const,
      amount: remainingValue * budgetTaxFactor("asset"),
      detail: `${formatMoney(monthlyAmount)} / ${locale === "fr" ? "mois" : "month"}`,
      project,
      noteId: investment.sourceNoteId ?? project.sourceNoteId ?? projectNoteIds(project)[0],
    })),
    ...budgetScopeProjects.flatMap((project) => (project.liabilities ?? []).map((liability) => ({
      id: liability.id,
      label: liability.label,
      category: "liability" as const,
      amount: liability.balance,
      detail: `${formatMoney(liability.monthlyPayment)} / ${locale === "fr" ? "mois" : "month"}${liability.annualRate === undefined ? "" : ` · ${liability.annualRate}%`}`,
      project,
      noteId: liability.sourceNoteId ?? liability.linkedNoteId,
    }))),
  ].filter((row) => (budgetCategoryFilter === "all" || row.category === budgetCategoryFilter)
    && budgetSourceMatches(row.noteId, row.project));
  const budgetCategoryLabel: Record<BudgetCategory, string> = {
    revenue: t.budgetRevenueCategory,
    expense: t.budgetExpenseCategory,
    salary: t.budgetSalaryCategory,
    bonus: t.budgetBonusCategory,
    asset: t.budgetAssetCategory,
    liability: t.budgetLiabilityCategory,
  };
  const budgetActiveProjects = budgetProjects.filter((item) => item.revenue > 0 || item.spending > 0
    || budgetRows.some((row) => row.project.id === item.project.id)).length;
  const budgetMaxMonthly = Math.max(1, ...budgetViewForecast.flatMap((month) => [month.revenue, month.spending, month.amortization]));
  const budgetMaxProject = Math.max(1, ...budgetProjects.map((item) => item.revenue + item.spending));
  const budgetMonths = budgetViewForecast.map((month) => month.label);
  const budgetChartTargetStep = budgetDaily ? budgetViewForecast.length <= 30 ? 24 : 8 : 64;
  const budgetChartWidth = Math.max(840, budgetViewForecast.length * budgetChartTargetStep + 104);
  const budgetChartLeft = 52;
  const budgetChartRight = budgetChartWidth - 52;
  const budgetChartStep = (budgetChartWidth - budgetChartLeft - 52) / budgetViewForecast.length;
  const budgetChartBarWidth = Math.min(22, Math.max(1, (budgetChartStep - 2) / 3));
  const budgetChartGroupWidth = budgetChartBarWidth * 3 + 2;
  const budgetChartLabelEvery = Math.max(1, Math.ceil(48 / budgetChartStep));
  const formatAxisMoney = (amount: number) => new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
    style: "currency",
    currency: workspace.settings.currency,
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(amount);
  const budgetFlowTicks = Array.from({ length: 5 }, (_tick, index) => ({
    y: 32 + index * 135 / 4,
    value: budgetMaxMonthly * (1 - index / 4),
  }));
  const budgetCumulativePoints = budgetViewForecast.reduce<{ value: number; x: number; monthIndex: number }[]>((points, month, monthIndex) => {
    const previousValue = points[points.length - 1]?.value ?? openingBalance;
    points.push({
      value: previousValue + month.revenue - month.spending,
      x: budgetChartLeft + (monthIndex + 1) * budgetChartStep,
      monthIndex,
    });
    return points;
  }, []);
  const budgetCumulativeMin = Math.min(0, openingBalance, ...budgetCumulativePoints.map((point) => point.value));
  const budgetCumulativeMax = Math.max(0, openingBalance, ...budgetCumulativePoints.map((point) => point.value));
  const budgetCumulativeRange = Math.max(1, budgetCumulativeMax - budgetCumulativeMin);
  const budgetCumulativeY = (value: number) => 167 - (value - budgetCumulativeMin) / budgetCumulativeRange * 135;
  const budgetCumulativeTicks = Array.from({ length: 5 }, (_tick, index) => ({
    y: 32 + index * 135 / 4,
    value: budgetCumulativeMax - budgetCumulativeRange * index / 4,
  }));
  const budgetCumulativePath = budgetCumulativePoints.length
    ? `M ${budgetChartLeft} ${budgetCumulativeY(openingBalance)} ${budgetCumulativePoints.map((point) => `L ${point.x} ${budgetCumulativeY(point.value)}`).join(" ")}`
    : "";
  const budgetLastDate = new Date(budgetEndDate);
  budgetLastDate.setDate(budgetLastDate.getDate() - 1);
  const budgetRangeFormatter = new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { year: "numeric", month: "short", day: "numeric" });
  const budgetDateRange = `${budgetRangeFormatter.format(budgetPeriodStartDate)} – ${budgetRangeFormatter.format(budgetLastDate)}`;
  const budgetHoveredMonth = budgetHoveredIndex === null ? undefined : budgetViewForecast[budgetHoveredIndex];
  const budgetHoveredCumulative = budgetHoveredIndex === null ? undefined : budgetCumulativePoints[budgetHoveredIndex]?.value;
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
        const loadedNotes = data.notes ?? [];
        const loadedProjects = (data.projects ?? []).map(normalizeProject).map((project) =>
          projectNoteIds(project).reduce((currentProject, noteId) => {
            const note = loadedNotes.find((candidate) => candidate.id === noteId);
            return note ? syncProjectNoteFinance(currentProject, note.id, note.content) : currentProject;
          }, project),
        );
        const hydrated = {
          ...starter,
          ...data,
          revision: data.revision ?? 0,
          notes: loadedNotes,
          events: data.events ?? [],
          projects: loadedProjects,
          workspaceIcon: data.workspaceIcon ?? "",
          settings: { ...starter.settings, ...data.settings },
          folders: data.folders ?? [],
          folderColors: data.folderColors ?? {},
          graphPositions: data.graphPositions ?? {},
        };
        workspaceRevisionRef.current = hydrated.revision ?? 0;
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
    const updateConnection = () => {
      setIsOnline(navigator.onLine);
      if (navigator.onLine) {
        void flushMutationQueue(() => setSaveState("saved"));
      }
    };
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandPaletteOpen((open) => !open);
      }
      if (event.key === "Escape") setCommandPaletteOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const channel = new BroadcastChannel(`crossvia:${selectedSpaceId}:notes`);
    channel.onmessage = (event: MessageEvent<{ noteId: string; from: string }>) => {
      if (event.data.noteId && event.data.noteId === selectedNoteId && event.data.from !== crypto.randomUUID()) {
        setNoteConflict(event.data.noteId);
      }
    };
    return () => channel.close();
  }, [selectedSpaceId, selectedNoteId]);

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
        const payload = {
          revision: workspaceRevisionRef.current,
          workspaceName: workspace.workspaceName,
          workspaceIcon: workspace.workspaceIcon,
          events: workspace.events,
          projects: workspace.projects,
          folderColors: workspace.folderColors,
          graphPositions: workspace.graphPositions,
          settings: { ...workspace.settings, locale, theme },
        };
        const saved = await spaceApiRequest<{ ok: true; revision: number }>("/api/workspace", selectedSpaceId, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        workspaceRevisionRef.current = saved.revision;
        setWorkspace((current) => ({ ...current, revision: saved.revision }));
        setSaveState("saved");
      } catch (error) {
        if (error instanceof ApiError && error.status === 409) {
          setWorkspaceConflict(true);
          setSaveState("error");
          return;
        }
        await queueMutation(spaceApiUrl("/api/workspace", selectedSpaceId), "PUT", {
          revision: workspaceRevisionRef.current,
          workspaceName: workspace.workspaceName,
          workspaceIcon: workspace.workspaceIcon,
          events: workspace.events,
          projects: workspace.projects,
          folderColors: workspace.folderColors,
          graphPositions: workspace.graphPositions,
          settings: { ...workspace.settings, locale, theme },
        }, `workspace:${selectedSpaceId}`);
        setSaveState("pending");
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    loaded,
    workspace.workspaceName,
    workspace.workspaceIcon,
    workspace.events,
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
        await Promise.all(notesToSave.map((note) =>
          queueMutation(spaceApiUrl(`/api/notes/${encodeURIComponent(note.id)}`, selectedSpaceId), "PUT", note, `note:${selectedSpaceId}:${note.id}`),
        ));
        setSaveState("pending");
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
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("pagehide", savePendingNotes);
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => {
      window.removeEventListener("pagehide", savePendingNotes);
      window.removeEventListener("beforeunload", warnBeforeUnload);
    };
  }, [loaded, dirtyNoteIds, workspace.notes, selectedSpaceId]);

  async function createNote(
    folderOrEvent?: string | MouseEvent<HTMLButtonElement>,
    projectId?: string,
    scheduledDate?: string,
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
          date: scheduledDate,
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

  function openCalendarEventForm(event?: CalendarEvent, startDate = calendarDate, endDate = startDate) {
    setCalendarEventError("");
    setEditingCalendarEventId(event?.id ?? "");
    setCalendarEventDraft(event
      ? { ...event, endDate: event.endDate ?? event.date, recurrenceUntil: event.recurrenceUntil ?? "" }
      : { ...newCalendarEventDraft(startDate), endDate });
    setCalendarEventFormOpen(true);
  }

  function moveCalendarMonth(offset: number) {
    const nextMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + offset, 1);
    const selectedDay = Number(calendarDate.slice(-2));
    const lastDay = new Date(nextMonth.getFullYear(), nextMonth.getMonth() + 1, 0).getDate();
    setCalendarMonth(nextMonth);
    setCalendarDate(localIsoDate(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), Math.min(selectedDay, lastDay))));
  }

  function saveCalendarEvent(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (calendarEventDraft.endDate < calendarEventDraft.date) {
      setCalendarEventError(locale === "fr" ? "La date de fin doit être après la date de début." : "The end date must be on or after the start date.");
      return;
    }
    if (calendarEventDraft.endTime <= calendarEventDraft.startTime) {
      setCalendarEventError(t.calendarInvalidTime);
      return;
    }
    const savedEvent: CalendarEvent = {
      id: editingCalendarEventId || crypto.randomUUID(),
      title: calendarEventDraft.title.trim(),
      date: calendarEventDraft.date,
      ...(calendarEventDraft.endDate !== calendarEventDraft.date ? { endDate: calendarEventDraft.endDate } : {}),
      startTime: calendarEventDraft.startTime,
      endTime: calendarEventDraft.endTime,
      timeZone: calendarEventDraft.timeZone,
      recurrence: calendarEventDraft.recurrence,
      ...(calendarEventDraft.recurrence !== "none" && calendarEventDraft.recurrenceUntil
        ? { recurrenceUntil: calendarEventDraft.recurrenceUntil }
        : {}),
    };
    setWorkspace((current) => ({
      ...current,
      events: editingCalendarEventId
        ? current.events.map((event) => event.id === editingCalendarEventId ? savedEvent : event)
        : [...current.events, savedEvent],
    }));
    setCalendarDate(savedEvent.date);
    setCalendarMonth(new Date(`${savedEvent.date}T12:00:00`));
    setCalendarEventFormOpen(false);
    setEditingCalendarEventId("");
    setCalendarEventError("");
  }

  function moveCalendarEvent(eventId: string, targetDate: string) {
    setWorkspace((current) => ({
      ...current,
      events: current.events.map((event) => {
        if (event.id !== eventId) return event;
        const start = new Date(`${event.date}T12:00:00`);
        const target = new Date(`${targetDate}T12:00:00`);
        const offset = Math.round((target.getTime() - start.getTime()) / 86400000);
        const shiftDate = (date: string) => {
          const shifted = new Date(`${date}T12:00:00`);
          shifted.setDate(shifted.getDate() + offset);
          return localIsoDate(shifted);
        };
        return {
          ...event,
          date: targetDate,
          ...(event.endDate ? { endDate: shiftDate(event.endDate) } : {}),
          ...(event.recurrenceUntil ? { recurrenceUntil: shiftDate(event.recurrenceUntil) } : {}),
        };
      }),
    }));
    setCalendarDate(targetDate);
  }

  function deleteCalendarEvent(eventId: string) {
    if (!window.confirm(t.calendarDeleteConfirmation)) return;
    setWorkspace((current) => ({
      ...current,
      events: current.events.filter((event) => event.id !== eventId),
    }));
    if (editingCalendarEventId === eventId) {
      setCalendarEventFormOpen(false);
      setEditingCalendarEventId("");
    }
  }

  function calendarRecurrenceLabel(recurrence: CalendarRecurrence) {
    return recurrence === "daily" ? t.calendarDaily
      : recurrence === "weekly" ? t.calendarWeekly
        : recurrence === "monthly" ? t.calendarMonthly
          : recurrence === "yearly" ? t.calendarYearly
            : t.calendarNoRepeat;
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

  async function moveFolderToParent(folder: string, parent: string) {
    const name = folder.split("/").pop() ?? folder;
    const target = [parent, name].filter(Boolean).join("/");
    if (target === folder || parent.startsWith(`${folder}/`)) return;
    try {
      const next = await spaceApiRequest<Workspace>("/api/folders", selectedSpaceId, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from: folder, to: target }),
      });
      setWorkspace(next);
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

  async function downloadWorkspaceBackup() {
    try {
      const response = await fetch(spaceApiUrl("/api/backup", selectedSpaceId));
      if (!response.ok) throw new Error(t.backupError);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `crossvia-${selectedSpaceId}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setSaveState("error");
    }
  }

  async function restoreWorkspaceBackup(file: File) {
    if (!window.confirm(t.confirmRestoreWorkspace)) return;
    try {
      const restored = await spaceApiRequest<Workspace>("/api/backup", selectedSpaceId, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: await file.text(),
      });
      const hydrated = {
        ...starter,
        ...restored,
        notes: restored.notes ?? [],
        projects: (restored.projects ?? []).map(normalizeProject),
        workspaceIcon: restored.workspaceIcon ?? "",
        settings: { ...starter.settings, ...restored.settings },
        folders: restored.folders ?? [],
        folderColors: restored.folderColors ?? {},
        graphPositions: restored.graphPositions ?? {},
      };
      setWorkspace(hydrated);
      setLocale(hydrated.settings.locale);
      setTheme(hydrated.settings.theme);
      setSelectedNoteId(hydrated.notes[0]?.id ?? "");
      setSaveState("saved");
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

  async function downloadNote(format: "markdown" | "html" | "pdf") {
    if (!selectedNote) return;
    if (format === "markdown") {
      window.location.assign(
        spaceApiUrl(`/api/notes/${encodeURIComponent(selectedNote.id)}/export`, selectedSpaceId),
      );
      return;
    }

    const printWindow = format === "pdf" ? window.open("", "_blank") : null;
    const { renderToStaticMarkup } = await import("react-dom/server");
    const title = selectedNote.title.replace(/[&<>"']/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[character] ?? character);
    const body = renderToStaticMarkup(
      <article className="export-document">
        <h1>{selectedNote.title}</h1>
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{selectedNote.content}</ReactMarkdown>
      </article>,
    );
    const html = `<!doctype html>
<html lang="${locale === "fr" ? "fr" : "en"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base href="${window.location.origin}/"><title>${title}</title>
<style>body{max-width:780px;margin:48px auto;padding:0 24px;color:#242b28;font:16px/1.7 system-ui,sans-serif}h1,h2,h3{line-height:1.25}h1{font-size:2em}a{color:#286b58}img{max-width:100%;height:auto}pre{overflow:auto;padding:14px;background:#f2f4f2}blockquote{margin-left:0;padding-left:16px;border-left:3px solid #aeb8b1;color:#58635c}table{border-collapse:collapse}th,td{padding:7px 10px;border:1px solid #cbd2cd}@media print{body{max-width:none;margin:0;padding:0}}</style>
</head><body>${body}${format === "pdf" ? "<script>window.addEventListener('load',()=>window.print())</script>" : ""}</body></html>`;
    const safeFilename = selectedNote.title.replace(/[\\/:*?"<>|]/g, "-") || t.untitled;

    if (format === "pdf") {
      if (!printWindow) return;
      printWindow.document.open();
      printWindow.document.write(html);
      printWindow.document.close();
      return;
    }

    const url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${safeFilename}.html`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function updateNote(patch: Partial<Note>) {
    if (!selectedNote) return;
    updateNoteById(selectedNote.id, patch);
  }

  function resizeNoteImage(source: string, width: number) {
    if (!selectedNote) return;
    updateNote({ content: resizeMarkdownImage(selectedNote.content, source, width) });
  }

  async function uploadNoteAttachments(files: FileList | File[], noteId: string) {
    const input = markdownInput.current;
    let cursor = input?.selectionStart ?? selectedNote?.content.length ?? 0;
    setAttachmentMessage("");
    for (const file of Array.from(files)) {
      try {
        const attachment = await spaceApiRequest<{ markdown: string }>(
          `/api/notes/${encodeURIComponent(noteId)}/attachments?filename=${encodeURIComponent(file.name)}`,
          selectedSpaceId,
          {
            method: "POST",
            headers: { "Content-Type": file.type || "application/octet-stream" },
            body: file,
          },
        );
        const currentContent = markdownInput.current?.value
          ?? workspace.notes.find((note) => note.id === noteId)?.content
          ?? "";
        cursor = Math.min(cursor, currentContent.length);
        const before = currentContent.slice(0, cursor);
        const after = currentContent.slice(cursor);
        const prefix = before && !before.endsWith("\n") ? "\n\n" : "";
        const suffix = after && !after.startsWith("\n") ? "\n\n" : "";
        const insertion = `${prefix}${attachment.markdown}${suffix}`;
        const content = `${before}${insertion}${after}`;
        cursor += insertion.length;
        updateNoteById(noteId, { content });
        setAttachmentMessage(locale === "fr" ? "Pièce jointe ajoutée." : "Attachment added.");
      } catch (error) {
        setAttachmentMessage(error instanceof Error ? error.message : (locale === "fr" ? "Échec de l’envoi." : "Upload failed."));
      }
    }
    requestAnimationFrame(() => {
      if (markdownInput.current) {
        markdownInput.current.focus();
        markdownInput.current.setSelectionRange(cursor, cursor);
      }
    });
  }

  function handleNoteDragOver(event: DragEvent<HTMLDivElement>) {
    if (!selectedNote || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setAttachmentDropActive(true);
  }

  function handleAttachmentDrop(event: DragEvent<HTMLDivElement>) {
    if (!selectedNote || !event.dataTransfer.files.length) return;
    event.preventDefault();
    setAttachmentDropActive(false);
    void uploadNoteAttachments(event.dataTransfer.files, selectedNote.id);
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
    if ("BroadcastChannel" in window) {
      const channel = new BroadcastChannel(`crossvia:${selectedSpaceId}:notes`);
      channel.postMessage({ noteId, from: crypto.randomUUID() });
      channel.close();
    }
    try {
      if (patch.content !== undefined) {
        window.localStorage.setItem(`crossvia-draft:${selectedSpaceId}:${noteId}`, patch.content);
      }
    } catch {
      // Draft recovery is best-effort when browser storage is unavailable.
    }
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
      const noteEntries = patch.content !== undefined && updatedNote
        ? noteFinanceEntries(noteId, updatedNote.content)
        : [];
      const noteInvestments = patch.content !== undefined && updatedNote
        ? noteFinanceInvestments(noteId, updatedNote.content)
        : [];
      const noteLiabilities = patch.content !== undefined && updatedNote
        ? noteFinanceLiabilities(noteId, updatedNote.content)
        : [];
      const requestedProjectName = [...noteEntries, ...noteInvestments, ...noteLiabilities].find((item) =>
        item.projectName?.toLocaleLowerCase() === updatedNote?.title.toLocaleLowerCase()
        && !current.projects.some((project) => project.name.toLocaleLowerCase() === item.projectName?.toLocaleLowerCase()),
      )?.projectName;
      const createdProject: Project | undefined = requestedProjectName && updatedNote
        ? {
            id: `project-${Date.now()}`,
            name: requestedProjectName,
            description: "",
            status: locale === "fr" ? "Planification" : "Planning",
            members: [],
            memberDetails: [],
            entries: [],
            investments: [],
            liabilities: [],
            tasks: [],
            noteIds: [noteId],
            sourceNoteId: noteId,
          }
        : undefined;
      const projectsToUpdate = createdProject ? [...current.projects, createdProject] : current.projects;
      const projects = patch.content !== undefined && updatedNote
        ? projectsToUpdate.map((project) => {
            const linked = projectNoteIds(project).includes(noteId);
            const entryTargeted = noteEntries.some((entry) => entry.projectName
              && (entry.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase() || entry.projectName === project.id));
            const targeted = noteInvestments.some((investment) => investment.projectName
              && (investment.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase() || investment.projectName === project.id));
            const debtTargeted = noteLiabilities.some((liability) => liability.projectName
              && (liability.projectName.toLocaleLowerCase() === project.name.toLocaleLowerCase() || liability.projectName === project.id));
            if (!linked && !entryTargeted && !targeted && !debtTargeted) return project;
            const nextProject = (entryTargeted || targeted || debtTargeted) && !linked
              ? { ...project, noteIds: [...projectNoteIds(project), noteId] }
              : project;
            return syncProjectNoteFinance(nextProject, noteId, updatedNote.content);
          })
        : current.projects;
      return {
        ...current,
        notes,
        ...(patch.content !== undefined && updatedNote ? { projects } : {}),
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
    const draggedFolder = event.dataTransfer.getData("application/x-crossvia-folder");
    if (draggedFolder && folder !== "Unfiled") {
      void moveFolderToParent(draggedFolder, folder);
    } else if (!draggedFolder) {
      moveNoteToFolder(event.dataTransfer.getData("text/plain"), folder);
    }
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

  function openLinkedFolder(folderPath: string) {
    const match = workspace.notes.find((note) =>
      note.folder === folderPath || note.folder.startsWith(`${folderPath}/`),
    );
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
    const projectId = `project-${Date.now()}`;
    const project: Project = {
      id: projectId,
      name: selectedNote.title || t.untitled,
      description:
        summary
          ?.replace(/\[\[([^\]]+)\]\]/g, "$1")
          .replace(/[*_`]/g, "")
          .slice(0, 180) ?? "",
      status: locale === "fr" ? "Planification" : "Planning",
      members: [],
      memberDetails: [],
      entries: noteFinanceEntries(selectedNote.id, selectedNote.content)
        .filter((entry) => !entry.projectName
          || entry.projectName.toLocaleLowerCase() === selectedNote.title.toLocaleLowerCase()
          || entry.projectName === projectId)
        .map((entry) => {
          const projectEntry = { ...entry };
          delete projectEntry.projectName;
          return projectEntry;
        }),
      investments: noteFinanceInvestments(selectedNote.id, selectedNote.content).filter((investment) =>
        !investment.projectName
        || investment.projectName.toLocaleLowerCase() === selectedNote.title.toLocaleLowerCase()
        || investment.projectName === projectId,
      ).map((investment) => investment.projectName ? { ...investment, projectName: projectId } : investment),
      liabilities: noteFinanceLiabilities(selectedNote.id, selectedNote.content).filter((liability) =>
        !liability.projectName
        || liability.projectName.toLocaleLowerCase() === selectedNote.title.toLocaleLowerCase()
        || liability.projectName === projectId,
      ).map((liability) => ({
        id: liability.id,
        label: liability.label,
        balance: liability.balance,
        monthlyPayment: liability.monthlyPayment,
        ...(liability.annualRate === undefined ? {} : { annualRate: liability.annualRate }),
        sourceNoteId: liability.sourceNoteId,
      })),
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

  function addInvestment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(investmentDraft.amount);
    const usefulLifeMonths = Number(investmentDraft.usefulLifeMonths);
    const validStartMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(investmentDraft.startMonth);
    if (!investmentDraft.label.trim() || !Number.isFinite(amount) || amount <= 0
      || !Number.isInteger(usefulLifeMonths) || usefulLifeMonths < 1
      || !validStartMonth || !workspace.projects.some((project) => project.id === investmentDraft.projectId)) return;
    const investment: Investment = {
      id: `investment-${Date.now()}`,
      label: investmentDraft.label.trim(),
      amount,
      usefulLifeMonths,
      startMonth: investmentDraft.startMonth,
    };
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === investmentDraft.projectId
        ? { ...project, investments: [...(project.investments ?? []), investment] }
        : project),
    }));
    setInvestmentDraft((current) => ({ ...current, label: "", amount: "" }));
  }

  function addLiability(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const balance = Number(liabilityDraft.balance);
    const monthlyPayment = liabilityDraft.monthlyPayment.trim() ? Number(liabilityDraft.monthlyPayment) : 0;
    const annualRate = liabilityDraft.annualRate.trim() ? Number(liabilityDraft.annualRate) : undefined;
    if (!liabilityDraft.label.trim() || !Number.isFinite(balance) || balance <= 0
      || !Number.isFinite(monthlyPayment) || monthlyPayment < 0
      || (annualRate !== undefined && (!Number.isFinite(annualRate) || annualRate < 0))
      || !workspace.projects.some((project) => project.id === liabilityDraft.projectId)) return;
    const liability: Liability = {
      id: editingLiabilityId || `liability-${Date.now()}`,
      label: liabilityDraft.label.trim(),
      balance,
      monthlyPayment,
      ...(annualRate === undefined ? {} : { annualRate }),
      ...(liabilityDraft.linkedNoteId ? { linkedNoteId: liabilityDraft.linkedNoteId } : {}),
    };
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === liabilityDraft.projectId
        ? {
            ...project,
            liabilities: editingLiabilityId
              ? (project.liabilities ?? []).map((item) => item.id === editingLiabilityId ? liability : item)
              : [...(project.liabilities ?? []), liability],
          }
        : project),
    }));
    setEditingLiabilityId("");
    setLiabilityDraft((current) => ({ ...current, label: "", balance: "", monthlyPayment: "", annualRate: "", linkedNoteId: "" }));
  }

  function beginLiabilityEdit(projectId: string, liability: Liability) {
    setEditingLiabilityId(liability.id);
    setLiabilityDraft({
      projectId,
      label: liability.label,
      balance: String(liability.balance),
      monthlyPayment: String(liability.monthlyPayment),
      annualRate: liability.annualRate === undefined ? "" : String(liability.annualRate),
      linkedNoteId: liability.linkedNoteId ?? "",
    });
  }

  function removeLiability(projectId: string, liabilityId: string) {
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === projectId
        ? { ...project, liabilities: (project.liabilities ?? []).filter((liability) => liability.id !== liabilityId) }
        : project),
    }));
    if (editingLiabilityId === liabilityId) {
      setEditingLiabilityId("");
      setLiabilityDraft((current) => ({ ...current, label: "", balance: "", monthlyPayment: "", annualRate: "", linkedNoteId: "" }));
    }
  }

  function addNoteFinanceCommand(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedNote) return;
    const label = noteFinanceDraft.label.trim().replace(/\|/g, "/").replace(/\s*\n\s*/g, " ");
    const enteredAmount = parseFinanceAmount(noteFinanceDraft.amount);
    const amount = noteFinanceDraft.kind !== "debt" && noteFinanceDraft.amountBasis === "ttc"
      ? Math.round((enteredAmount / vatMultiplier + Number.EPSILON) * 100) / 100
      : enteredAmount;
    const project = workspace.projects.find((item) => item.id === noteFinanceDraft.projectId);
    const projectName = noteFinanceDraft.projectId === "__create_from_note__"
      ? selectedNote.title.trim() || t.untitled
      : project?.name;
    if (!label || !projectName) return;
    let command = "";
    if (noteFinanceDraft.kind === "revenue" || noteFinanceDraft.kind === "expense") {
      if (!Number.isFinite(amount) || amount <= 0) return;
      const commandType = noteFinanceDraft.kind === "revenue"
        ? locale === "fr" ? "revenu" : "revenue"
        : locale === "fr" ? "depense" : "expense";
      const frequency = noteFinanceDraft.frequency === "monthly"
        ? locale === "fr" ? "mensuel" : "monthly"
        : noteFinanceDraft.frequency === "annual"
          ? locale === "fr" ? "annuel" : "annual"
          : locale === "fr" ? "ponctuel" : "one-time";
      command = `/${commandType} ${amount} ${frequency} ${label} | ${projectName}`;
    } else if (noteFinanceDraft.kind === "investment") {
      const usefulLifeMonths = Number(noteFinanceDraft.usefulLifeMonths);
      const validStartMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(noteFinanceDraft.startMonth);
      if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(usefulLifeMonths)
        || usefulLifeMonths < 1 || !validStartMonth) return;
      const commandType = locale === "fr" ? "investissement" : "investment";
      command = `/${commandType} ${label} | ${amount} | ${usefulLifeMonths} | ${noteFinanceDraft.startMonth} | ${projectName}`;
    } else {
      const monthlyPayment = noteFinanceDraft.monthlyPayment.trim()
        ? parseFinanceAmount(noteFinanceDraft.monthlyPayment)
        : 0;
      const annualRate = noteFinanceDraft.annualRate.trim()
        ? parseFinanceAmount(noteFinanceDraft.annualRate)
        : 0;
      if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(monthlyPayment) || monthlyPayment < 0
        || !Number.isFinite(annualRate) || annualRate < 0) return;
      const commandType = locale === "fr" ? "dette" : "debt";
      command = `/${commandType} ${label} | ${amount} | ${monthlyPayment} | ${annualRate} | ${projectName}`;
    }
    const content = selectedNote.content.trim()
      ? `${selectedNote.content.trim()}\n\n${command}`
      : command;
    updateNote({ content });
    setNoteFinanceFormOpen(false);
    setNoteFinanceDraft({ kind: "revenue", projectId: "", label: "", amount: "", amountBasis: "ht", frequency: "monthly", usefulLifeMonths: "36", startMonth: monthKeyOffset(0), monthlyPayment: "", annualRate: "" });
  }

  function removeInvestment(projectId: string, investmentId: string) {
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === projectId
        ? { ...project, investments: (project.investments ?? []).filter((investment) => investment.id !== investmentId) }
        : project),
    }));
  }

  function addTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProject || !taskDraft.trim()) return;
    const task: Task = {
      id: `task-${Date.now()}`,
      text: taskDraft.trim(),
      done: false,
      dueDate: taskDueDate || undefined,
      priority: taskPriority,
      assignee: taskAssignee.trim() || undefined,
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
    setTaskDueDate("");
    setTaskPriority("medium");
    setTaskAssignee("");
  }

  function updateTask(taskId: string, patch: Partial<Task>) {
    if (!selectedProject) return;
    setWorkspace((current) => ({
      ...current,
      projects: current.projects.map((project) => project.id === selectedProject.id
        ? { ...project, tasks: (project.tasks ?? []).map((task) => task.id === taskId ? { ...task, ...patch } : task) }
        : project),
    }));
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
    const bonusAmount = memberEditDraft.bonusAmount.trim() ? Number(memberEditDraft.bonusAmount) : 0;
    const bonusMonthIsValid = /^\d{4}-(0[1-9]|1[0-2])$/.test(memberEditDraft.bonusMonth);
    if (!Number.isFinite(salaryAmount) || salaryAmount < 0
      || !Number.isFinite(bonusAmount) || bonusAmount < 0
      || (bonusAmount > 0 && !bonusMonthIsValid)) return;
    const details: MemberDetails = {
      role: memberEditDraft.role.trim() || defaultMemberDetails(editingMemberIndex).role,
      salaryAmount,
      salaryFrequency: memberEditDraft.salaryFrequency,
      bonusAmount,
      bonusMonth: bonusAmount > 0 ? memberEditDraft.bonusMonth : "",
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
    setMemberEditDraft({ name: "", role: "", salaryAmount: "", salaryFrequency: "annual", bonusAmount: "", bonusMonth: "", noteIds: [], color: "mint" });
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

  const noteBacklinks = selectedNote
    ? workspace.notes.filter((note) => note.id !== selectedNote.id && Array.from(note.content.matchAll(/\[\[([^\]]+)\]\]/g)).some((match) => {
        const target = resolveNoteLink(match[1], workspace.notes);
        return target?.id === selectedNote.id;
      }))
    : [];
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
  const maxNoteConnections = mostConnectedNotes[0]?.connections ?? 1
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

  const commandResults = workspace.notes
    .filter((note) => `${note.title} ${note.folder}`.toLocaleLowerCase().includes(commandQuery.toLocaleLowerCase().trim()))
    .slice(0, 8);

  return (
    <div className={`app-shell ${theme === "dark" ? "theme-dark" : ""}`}>
      {workspaceConflict && (
        <div className="conflict-backdrop" role="dialog" aria-modal="true" aria-labelledby="workspace-conflict-title">
          <div className="conflict-dialog">
            <h2 id="workspace-conflict-title">{t.workspaceConflictTitle}</h2>
            <p>{t.workspaceConflictCopy}</p>
            <div className="conflict-actions">
              <button type="button" className="secondary-button" onClick={() => void downloadWorkspaceBackup()}>{t.backupWorkspace}</button>
              <button type="button" className="primary-button" onClick={() => window.location.reload()}>{locale === "fr" ? "Recharger" : "Reload"}</button>
            </div>
          </div>
        </div>
      )}
      {noteConflict && (
        <div className="conflict-toast" role="alert">
          <span>{locale === "fr" ? "Cette note a été modifiée dans un autre onglet." : "This note was changed in another tab."}</span>
          <button type="button" className="secondary-button" onClick={async () => {
            const latest = await spaceApiRequest<Note>(`/api/notes/${encodeURIComponent(noteConflict)}`, selectedSpaceId);
            setWorkspace((current) => ({ ...current, notes: current.notes.map((note) => note.id === latest.id ? latest : note) }));
            setNoteConflict("");
          }}>{locale === "fr" ? "Recharger la note" : "Reload note"}</button>
          <button type="button" className="icon-button mini-icon" aria-label={t.close} onClick={() => setNoteConflict("")}><X size={14} /></button>
        </div>
      )}
      {commandPaletteOpen && (
        <div className="command-backdrop" role="dialog" aria-modal="true" aria-label={t.commandPlaceholder} onMouseDown={(event) => { if (event.target === event.currentTarget) setCommandPaletteOpen(false); }}>
          <div className="command-palette">
            <div className="command-input-row"><Search size={16} /><input autoFocus value={commandQuery} onChange={(event) => setCommandQuery(event.target.value)} placeholder={t.commandPlaceholder} /></div>
            <div className="command-results">
              <button type="button" onClick={() => { setCommandPaletteOpen(false); void createNote(); }}><Plus size={15} /><span>{t.newNote}</span><kbd>New</kbd></button>
              {([['projects', t.projects], ['calendar', t.calendar], ['graph', t.graph], ['statistics', t.statistics], ['budget', t.budget]] as Array<[View, string]>).filter(([, label]) => label.toLocaleLowerCase().includes(commandQuery.toLocaleLowerCase())).map(([nextView, label]) => (
                <button type="button" key={nextView} onClick={() => { setView(nextView); setCommandPaletteOpen(false); }}><ChevronRight size={15} /><span>{label}</span></button>
              ))}
              {commandResults.map((note) => (
                <button type="button" key={note.id} onClick={() => { setSelectedNoteId(note.id); setView('notes'); setCommandPaletteOpen(false); }}><FileText size={15} /><span><strong>{note.title}</strong><small>{note.folder}</small></span></button>
              ))}
            </div>
          </div>
        </div>
      )}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""} ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className="brand-name">crossvia</span>
          <button
            type="button"
            className="icon-button sidebar-navigation-toggle"
            title={sidebarCollapsed ? t.expandNavigation : t.collapseNavigation}
            aria-label={sidebarCollapsed ? t.expandNavigation : t.collapseNavigation}
            aria-pressed={sidebarCollapsed}
            aria-controls="main-nav"
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            <ChevronDown className="sidebar-navigation-toggle-icon" size={17} />
          </button>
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
                title={spaces.find((space) => space.id === selectedSpaceId)?.name ?? ""}
                aria-label={t.workspace}
                disabled={!loaded || dirtyNoteIds.length > 0}
                onChange={(event) => setSelectedSpaceId(event.target.value)}
              >
                {spaces.map((space) => (
                  <option key={space.id} value={space.id}>{space.name}</option>
                ))}
              </select>
              <span>{t.workspace}</span>
            </div>
          )}
          <div className="workspace-actions">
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
            <button
              className="icon-button mini-icon workspace-backup"
              type="button"
              title={t.backupWorkspace}
              aria-label={t.backupWorkspace}
              onClick={() => void downloadWorkspaceBackup()}
            >
              <Download size={13} />
            </button>
            <button
              className="icon-button mini-icon workspace-restore"
              type="button"
              title={t.restoreWorkspace}
              aria-label={t.restoreWorkspace}
              onClick={() => backupInput.current?.click()}
            >
              <Upload size={13} />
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
          <input
            ref={backupInput}
            className="hidden-file-input"
            type="file"
            accept="application/json,.json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void restoreWorkspaceBackup(file);
              event.currentTarget.value = "";
            }}
          />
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
        <div className={`main-nav-section${pageNavigationCompact ? " main-nav-section-compact" : ""}`}>
          <div className="main-nav-heading">
            <span>{t.mainNavigation}</span>
            <button
              type="button"
              className="icon-button main-nav-toggle"
              title={pageNavigationCompact ? t.expandPageNavigation : t.collapsePageNavigation}
              aria-label={pageNavigationCompact ? t.expandPageNavigation : t.collapsePageNavigation}
              aria-pressed={pageNavigationCompact}
              aria-controls="main-nav"
              onClick={() => setPageNavigationCompact((compact) => !compact)}
            >
              <ChevronDown className={`main-nav-toggle-icon${pageNavigationCompact ? " is-collapsed" : ""}`} size={15} />
            </button>
          </div>
          <nav className={`main-nav${pageNavigationCompact ? " main-nav-compact" : ""}`} id="main-nav" aria-label={t.mainNavigation}>
          <button
            className={`nav-item ${view === "notes" ? "nav-active" : ""}`}
            title={t.notes}
            aria-label={t.notes}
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
            title={t.projects}
            aria-label={t.projects}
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
            className={`nav-item ${view === "calendar" ? "nav-active" : ""}`}
            title={t.calendar}
            aria-label={t.calendar}
            onClick={() => {
              setView("calendar");
              setMobileOpen(false);
            }}
          >
            <CalendarDays size={17} />
            <span>{t.calendar}</span>
            <span className="nav-count">{workspace.events.length + workspace.notes.filter((note) => note.date).length}</span>
          </button>
          <button
            className={`nav-item ${view === "graph" ? "nav-active" : ""}`}
            title={t.graph}
            aria-label={t.graph}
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
            title={t.statistics}
            aria-label={t.statistics}
            onClick={() => {
              setView("statistics");
              setMobileOpen(false);
            }}
          >
            <BarChart3 size={17} />
            <span>{t.statistics}</span>
          </button>
          <button
            className={`nav-item ${view === "budget" ? "nav-active" : ""}`}
            title={t.budget}
            aria-label={t.budget}
            onClick={() => {
              setView("budget");
              setMobileOpen(false);
            }}
          >
            <WalletCards size={17} />
            <span>{t.budget}</span>
          </button>
          </nav>
        </div>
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
        <div className="search-scopes" role="group" aria-label={t.search}>
          {([['all', t.searchAll], ['title', t.searchTitle], ['content', t.searchContent], ['folder', t.searchFolder]] as Array<["all" | "title" | "content" | "folder", string]>).map(([scope, label]) => (
            <button type="button" key={scope} className={searchScope === scope ? "active" : ""} aria-pressed={searchScope === scope} onClick={() => setSearchScope(scope)}>{label}</button>
          ))}
        </div>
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
                    draggable={folder !== "Unfiled" && folder !== "Sans dossier"}
                    onDragStart={(event) => {
                      event.stopPropagation();
                      event.dataTransfer.setData("application/x-crossvia-folder", folder);
                      event.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => setDragOverFolder(null)}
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
          <div className="installed-version">
            {installedVersion && <span>Crossvia {installedVersion}</span>}
            <a href="https://github.com/czantoine/crossvia" target="_blank" rel="noreferrer">GitHub</a>
            <a href="https://czantoine.github.io/crossvia/operations/" target="_blank" rel="noreferrer">Docs</a>
          </div>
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
        {!isOnline && (
          <div className="offline-notice" role="status" aria-live="polite">
            {locale === "fr" ? "Hors ligne — vos modifications restent sur cet appareil." : "Offline — your changes stay on this device."}
          </div>
        )}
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
                  : view === "calendar"
                    ? t.calendar
                  : view === "graph"
                    ? t.graph
                    : view === "statistics"
                      ? t.statistics
                      : t.budget}
            </strong>
          </div>
          <div className="topbar-actions">
            {(view === "projects" || view === "budget") && (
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
                : saveState === "pending"
                  ? (locale === "fr" ? "En attente" : "Pending")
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
            <Suspense fallback={<div className="graph-loading" />}>
              <NotesView
                selectedNote={selectedNote}
                workspace={workspace}
                locale={locale}
                t={t}
                folders={folders}
                updateNote={updateNote}
                createProjectFromNote={createProjectFromNote}
                downloadNote={downloadNote}
                removeNote={removeNote}
                isRootFolder={isRootFolder}
                noteUsesFolderColor={noteUsesFolderColor}
                noteColorOptions={noteColorOptions}
                vatRate={vatRate}
                noteFinanceFormOpen={noteFinanceFormOpen}
                setNoteFinanceFormOpen={setNoteFinanceFormOpen}
                noteFinanceDraft={noteFinanceDraft}
                setNoteFinanceDraft={setNoteFinanceDraft}
                addNoteFinanceCommand={addNoteFinanceCommand}
                markdownInput={markdownInput}
                attachmentDropActive={attachmentDropActive}
                handleNoteDragOver={handleNoteDragOver}
                handleAttachmentDrop={handleAttachmentDrop}
                setAttachmentDropActive={setAttachmentDropActive}
                updateCompletion={updateCompletion}
                completion={completion}
                setCompletion={setCompletion}
                completionItems={completionItems}
                insertCompletion={insertCompletion}
                attachmentMessage={attachmentMessage}
                markdownOutputPane={markdownOutputPane}
                markdownPaneView={markdownPaneView}
                setMarkdownPaneView={setMarkdownPaneView}
                selectedMarkdownImage={selectedMarkdownImage}
                setSelectedMarkdownImage={setSelectedMarkdownImage}
                markdownImageWidth={markdownImageWidth}
                resizeNoteImage={resizeNoteImage}
                folderPaths={folderPaths}
                notePreviewMarkdown={notePreviewMarkdown}
                openLinkedNote={openLinkedNote}
                openLinkedFolder={openLinkedFolder}
                setSelectedProjectId={setSelectedProjectId}
                setView={setView}
                setSelectedNoteId={setSelectedNoteId}
                setWorkspace={setWorkspace}
                graphNodes={graphNodes}
                selectedSpaceId={selectedSpaceId}
                createNote={() => void createNote()}
                noteInvestmentNeedsProject={noteInvestmentNeedsProject}
                noteTaggedPeople={noteTaggedPeople}
                noteLinks={noteLinks}
                noteBacklinks={noteBacklinks}
                linkedProjects={linkedProjects}
                noteDisplayColor={noteDisplayColor}
              />
            </Suspense>
          )}

          {view === "graph" && (
            <Suspense fallback={<div className="graph-loading" />}><GraphCanvas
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
            /></Suspense>
          )}

          {view === "calendar" && (
            <Suspense fallback={<div className="graph-loading" />}>
              <CalendarView
                locale={locale}
                t={t}
                calendarMonth={calendarMonth}
                calendarDate={calendarDate}
                calendarCells={calendarCells}
                calendarWeekdays={calendarWeekdays}
                calendarNotesByDate={calendarNotesByDate}
                calendarEventsByDate={calendarEventsByDate}
                selectedCalendarLabel={selectedCalendarLabel}
                selectedCalendarEvents={selectedCalendarEvents}
                selectedCalendarNotes={selectedCalendarNotes}
                calendarEventFormOpen={calendarEventFormOpen}
                editingCalendarEventId={editingCalendarEventId}
                calendarEventError={calendarEventError}
                calendarEventDraft={calendarEventDraft}
                calendarTimeZones={calendarTimeZones}
                hasDatedNotes={workspace.notes.some((note) => note.date)}
                setCalendarDate={setCalendarDate}
                setCalendarMonth={setCalendarMonth}
                setCalendarEventFormOpen={setCalendarEventFormOpen}
                setCalendarEventError={setCalendarEventError}
                setCalendarEventDraft={setCalendarEventDraft}
                setSelectedNoteId={setSelectedNoteId}
                setView={setView}
                moveCalendarMonth={moveCalendarMonth}
                openCalendarEventForm={openCalendarEventForm}
                moveCalendarEvent={moveCalendarEvent}
                saveCalendarEvent={saveCalendarEvent}
                deleteCalendarEvent={deleteCalendarEvent}
                createCalendarNote={() => void createNote("Unfiled", undefined, calendarDate)}
                selectToday={() => {
                  const today = new Date();
                  setCalendarMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                  setCalendarDate(localIsoDate(today));
                }}
                calendarRecurrenceLabel={calendarRecurrenceLabel}
                noteColorHex={noteColorHex}
              />
            </Suspense>
          )}

          {view === "statistics" && (
            <Suspense fallback={<div className="graph-loading" />}>
              <StatisticsView
                workspace={workspace}
                folderPaths={folderPaths}
                statisticsLinks={statisticsLinks}
                mostConnectedNotes={mostConnectedNotes}
                folderStatistics={folderStatistics}
                rootNoteCount={rootNoteCount}
                connectedNoteCount={connectedNoteCount}
                maxNoteConnections={maxNoteConnections}
                t={t}
                folderColor={folderColor}
                onOpenNote={(noteId) => { setSelectedNoteId(noteId); setView("notes") }}
                onOpenGraph={() => setView("graph")}
              />
            </Suspense>
          )}
          {view === "budget" && (
            <Suspense fallback={<div className="graph-loading" />}>
              <BudgetView
                workspace={workspace}
                locale={locale}
                t={t}
                folderPaths={folderPaths}
                budgetNotesInFolder={budgetNotesInFolder}
                formatMoney={formatMoney}
                formatAxisMoney={formatAxisMoney}
                openingBalance={openingBalance}
                vatRate={vatRate}
                budgetProjectFilter={budgetProjectFilter}
                setBudgetProjectFilter={setBudgetProjectFilter}
                budgetCategoryFilter={budgetCategoryFilter}
                setBudgetCategoryFilter={setBudgetCategoryFilter}
                budgetCategoryLabel={budgetCategoryLabel}
                budgetTaxMode={budgetTaxMode}
                setBudgetTaxMode={setBudgetTaxMode}
                budgetFolderFilter={budgetFolderFilter}
                setBudgetFolderFilter={setBudgetFolderFilter}
                budgetNoteFilter={budgetNoteFilter}
                setBudgetNoteFilter={setBudgetNoteFilter}
                budgetHorizon={budgetHorizon}
                setBudgetHorizon={setBudgetHorizon}
                budgetHorizonUnit={budgetHorizonUnit}
                setBudgetHorizonUnit={setBudgetHorizonUnit}
                budgetGranularity={budgetGranularity}
                setBudgetGranularity={setBudgetGranularity}
                setWorkspace={setWorkspace}
                budgetClosingBalance={budgetClosingBalance}
                budgetTotals={budgetTotals}
                budgetPayrollTotal={budgetPayrollTotal}
                budgetRemainingValue={budgetRemainingValue}
                budgetLiabilityTotal={budgetLiabilityTotal}
                investmentDraft={investmentDraft}
                setInvestmentDraft={setInvestmentDraft}
                addInvestment={addInvestment}
                investmentRows={investmentRows}
                removeInvestment={removeInvestment}
                budgetDaily={budgetDaily}
                budgetDateRange={budgetDateRange}
                budgetChartWidth={budgetChartWidth}
                budgetFlowTicks={budgetFlowTicks}
                budgetCumulativeTicks={budgetCumulativeTicks}
                budgetChartLeft={budgetChartLeft}
                budgetChartRight={budgetChartRight}
                budgetCumulativeY={budgetCumulativeY}
                budgetViewForecast={budgetViewForecast}
                budgetMonths={budgetMonths}
                budgetChartStep={budgetChartStep}
                budgetChartGroupWidth={budgetChartGroupWidth}
                budgetChartBarWidth={budgetChartBarWidth}
                budgetChartLabelEvery={budgetChartLabelEvery}
                budgetMaxMonthly={budgetMaxMonthly}
                budgetCumulativePath={budgetCumulativePath}
                budgetCumulativePoints={budgetCumulativePoints}
                budgetHoveredIndex={budgetHoveredIndex}
                setBudgetHoveredIndex={setBudgetHoveredIndex}
                budgetHoveredMonth={budgetHoveredMonth}
                budgetHoveredCumulative={budgetHoveredCumulative}
                budgetActiveProjects={budgetActiveProjects}
                budgetProjects={budgetProjects}
                budgetMaxProject={budgetMaxProject}
                liabilityDraft={liabilityDraft}
                setLiabilityDraft={setLiabilityDraft}
                editingLiabilityId={editingLiabilityId}
                setEditingLiabilityId={setEditingLiabilityId}
                addLiability={addLiability}
                beginLiabilityEdit={beginLiabilityEdit}
                removeLiability={removeLiability}
                budgetRows={budgetRows}
                setSelectedProjectId={setSelectedProjectId}
                setSelectedNoteId={setSelectedNoteId}
                setView={setView}
              />
            </Suspense>
          )}

          {view === "projects" && (
            <Suspense fallback={<div className="graph-loading" />}>
              <ProjectsView
                workspace={workspace}
                locale={locale}
                t={t}
                selectedProject={selectedProject}
                setWorkspace={setWorkspace}
                setSelectedProjectId={setSelectedProjectId}
                setSelectedNoteId={setSelectedNoteId}
                setView={setView}
                createProject={createProject}
                deleteProject={deleteProject}
                formatMoney={formatMoney}
                formatBudgetMonth={formatBudgetMonth}
                projectStatus={projectStatus}
                openEmojiPickerFor={openEmojiPickerFor}
                setOpenEmojiPickerFor={setOpenEmojiPickerFor}
                emojiOptions={emojiOptions}
                taskDraft={taskDraft}
                setTaskDraft={setTaskDraft}
                taskDueDate={taskDueDate}
                setTaskDueDate={setTaskDueDate}
                taskPriority={taskPriority}
                setTaskPriority={setTaskPriority}
                taskAssignee={taskAssignee}
                setTaskAssignee={setTaskAssignee}
                editingTaskId={editingTaskId}
                setEditingTaskId={setEditingTaskId}
                taskEditDraft={taskEditDraft}
                setTaskEditDraft={setTaskEditDraft}
                toggleTask={toggleTask}
                updateTask={updateTask}
                saveTaskEdit={saveTaskEdit}
                removeTask={removeTask}
                addTask={addTask}
                attachNoteToProject={attachNoteToProject}
                unlinkNoteFromProject={unlinkNoteFromProject}
                entryDraft={entryDraft}
                setEntryDraft={setEntryDraft}
                editingEntryId={editingEntryId}
                setEditingEntryId={setEditingEntryId}
                entryEditDraft={entryEditDraft}
                setEntryEditDraft={setEntryEditDraft}
                beginEntryEdit={beginEntryEdit}
                saveEntryEdit={saveEntryEdit}
                removeEntry={removeEntry}
                addEntry={addEntry}
                personDraft={personDraft}
                setPersonDraft={setPersonDraft}
                addPerson={addPerson}
                editingMemberIndex={editingMemberIndex}
                setEditingMemberIndex={setEditingMemberIndex}
                memberEditDraft={memberEditDraft}
                setMemberEditDraft={setMemberEditDraft}
                saveMemberEdit={saveMemberEdit}
                removeMember={removeMember}
              />
            </Suspense>
          )}
        </main>
      </section>
    </div>
  );
}

export default App;
