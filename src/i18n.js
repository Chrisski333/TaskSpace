/**
 * TaskSpace – translations (German, English, French, Dutch).
 *
 * Every language is a flat object mapping a key to its text. `_name` is the
 * language's own name, shown in the language selector. To add a language,
 * copy one block, translate it and add a matching entry to LOCALES.
 * Missing keys automatically fall back to English (see `t()`).
 */
const I18N = {
  de: {
    // Additions in 1.0.2: task sorting, multiple calendars, application menu
    manual: 'Manuell', calendars: 'Kalender', newCalendar: 'Neuer Kalender', allCalendars: 'Alle Kalender', color: 'Farbe', targetCalendar: 'Zielkalender', newCalendarFromFile: 'Neuer Kalender aus Datei', defaultCalendar: 'Mein Kalender', showHide: 'Ein-/Ausblenden', calendarRequired: 'Mindestens ein Kalender muss bestehen bleiben.', menuFile: 'Datei', menuEdit: 'Bearbeiten', menuView: 'Ansicht', menuWindow: 'Fenster', menuHelp: 'Hilfe', newTask: 'Neue Aufgabe', undo: 'Rückgängig', redo: 'Wiederholen', cut: 'Ausschneiden', copy: 'Kopieren', paste: 'Einfügen', selectAll: 'Alles auswählen', reload: 'Neu laden', toggleDevTools: 'Entwicklerwerkzeuge', resetZoom: 'Originalgröße', zoomIn: 'Vergrößern', zoomOut: 'Verkleinern', toggleFullscreen: 'Vollbild', minimize: 'Minimieren', closeWindow: 'Fenster schließen', quit: 'TaskSpace beenden', hide: 'TaskSpace ausblenden', hideOthers: 'Andere ausblenden', unhide: 'Alle einblenden', services: 'Dienste', front: 'Alle nach vorne bringen', windowZoom: 'Zoomen',
    _name: 'Deutsch',
    myDay: 'Mein Tag', tasks: 'Aufgaben', calendar: 'Kalender', planner: 'Planer', projects: 'Projekte', settings: 'Einstellungen',
    important: 'Wichtig', planned: 'Geplant', allTasks: 'Alle Aufgaben', completed: 'Erledigt', lists: 'Listen', newList: 'Neue Liste',
    addTask: 'Aufgabe hinzufügen', addStep: 'Schritt hinzufügen', steps: 'Schritte', addToMyDay: 'Zu „Mein Tag" hinzufügen', removeFromMyDay: 'Aus „Mein Tag" entfernen',
    repeat: 'Wiederholen', none: 'Keine', daily: 'Täglich', weekly: 'Wöchentlich', monthly: 'Monatlich', yearly: 'Jährlich',
    showCompleted: 'Erledigte anzeigen', hideCompleted: 'Erledigte ausblenden', due: 'Fällig', overdue: 'Überfällig', priority: 'Priorität', low: 'Niedrig', normal: 'Normal', high: 'Hoch', urgent: 'Dringend',
    new: 'Neu', save: 'Speichern', cancel: 'Abbrechen', delete: 'Löschen', edit: 'Bearbeiten', close: 'Schließen', rename: 'Umbenennen',
    title: 'Titel', notes: 'Notizen', start: 'Beginn', end: 'Ende', allDay: 'Ganztägig', location: 'Ort', category: 'Kategorie', reminder: 'Erinnerung',
    minutesBefore: 'Minuten vorher', search: 'Suchen…', today: 'Heute', tomorrow: 'Morgen', month: 'Monat', week: 'Woche', workWeek: 'Arbeitswoche', day: 'Tag', agenda: 'Terminliste',
    newEvent: 'Neuer Termin', event: 'Termin', noItems: 'Keine Einträge', confirmDelete: 'Wirklich löschen?', name: 'Name', list: 'Liste',
    newPlan: 'Neuer Plan', newBucket: 'Neuer Bucket', addCard: 'Aufgabe hinzufügen', progress: 'Status', notStarted: 'Nicht begonnen', inProgress: 'In Bearbeitung',
    assignee: 'Zugewiesen an', labels: 'Bezeichnungen', board: 'Board', charts: 'Diagramme', plans: 'Pläne', bucket: 'Bucket', checklist: 'Checkliste', addItem: 'Element hinzufügen', noPlan: 'Erstellen Sie einen Plan, um zu beginnen.',
    newProject: 'Neues Projekt', taskName: 'Vorgangsname', duration: 'Dauer', days: 'Tage', finish: 'Ende', predecessors: 'Vorgänger', resources: 'Ressourcen', percentDone: '% abgeschl.',
    addRow: 'Vorgang hinzufügen', indent: 'Einrücken', outdent: 'Ausrücken', milestone: 'Meilenstein', projectStart: 'Projektbeginn', noProject: 'Erstellen Sie ein Projekt, um zu beginnen.', moveUp: 'Nach oben', moveDown: 'Nach unten', criticalPath: 'Kritischer Pfad', zoom: 'Zoom',
    language: 'Sprache', theme: 'Design', light: 'Hell', dark: 'Dunkel', system: 'System', weekStart: 'Wochenbeginn', monday: 'Montag', sunday: 'Sonntag',
    data: 'Daten', exportData: 'Daten exportieren (JSON)', importData: 'Daten importieren (JSON)', exportIcs: 'Kalender exportieren (iCalendar .ics)', importIcs: 'Kalender importieren (iCalendar .ics)', imported: 'Import abgeschlossen', exported: 'Export abgeschlossen',
    about: 'Über TaskSpace', aboutText: 'Kalender, Termin- und Aufgabenverwaltung sowie Projektmanagement in einer App.',
    workHours: 'Arbeitszeit', upcoming: 'Anstehend', tasksDueToday: 'Heute fällig', eventsToday: 'Heutige Termine', goodMorning: 'Guten Morgen', goodDay: 'Guten Tag', goodEvening: 'Guten Abend',
    catNone: 'Keine', catBlue: 'Blau', catGreen: 'Grün', catRed: 'Rot', catPurple: 'Lila', catOrange: 'Orange', catYellow: 'Gelb', overview: 'Übersicht', total: 'Gesamt', untitled: 'Ohne Titel', defaultList: 'Aufgaben', defaultBucket: 'Zu erledigen', convertToTask: 'Als Aufgabe übernehmen'
  },
  en: {
    // Additions in 1.0.2: task sorting, multiple calendars, application menu
    manual: 'Manual', calendars: 'Calendars', newCalendar: 'New calendar', allCalendars: 'All calendars', color: 'Colour', targetCalendar: 'Target calendar', newCalendarFromFile: 'New calendar from file', defaultCalendar: 'My calendar', showHide: 'Show / hide', calendarRequired: 'At least one calendar must remain.', menuFile: 'File', menuEdit: 'Edit', menuView: 'View', menuWindow: 'Window', menuHelp: 'Help', newTask: 'New task', undo: 'Undo', redo: 'Redo', cut: 'Cut', copy: 'Copy', paste: 'Paste', selectAll: 'Select all', reload: 'Reload', toggleDevTools: 'Developer tools', resetZoom: 'Actual size', zoomIn: 'Zoom in', zoomOut: 'Zoom out', toggleFullscreen: 'Full screen', minimize: 'Minimise', closeWindow: 'Close window', quit: 'Quit TaskSpace', hide: 'Hide TaskSpace', hideOthers: 'Hide others', unhide: 'Show all', services: 'Services', front: 'Bring all to front', windowZoom: 'Zoom',
    _name: 'English',
    myDay: 'My Day', tasks: 'Tasks', calendar: 'Calendar', planner: 'Planner', projects: 'Projects', settings: 'Settings',
    important: 'Important', planned: 'Planned', allTasks: 'All tasks', completed: 'Completed', lists: 'Lists', newList: 'New list',
    addTask: 'Add a task', addStep: 'Add step', steps: 'Steps', addToMyDay: 'Add to My Day', removeFromMyDay: 'Remove from My Day',
    repeat: 'Repeat', none: 'None', daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly',
    showCompleted: 'Show completed', hideCompleted: 'Hide completed', due: 'Due', overdue: 'Overdue', priority: 'Priority', low: 'Low', normal: 'Normal', high: 'High', urgent: 'Urgent',
    new: 'New', save: 'Save', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', close: 'Close', rename: 'Rename',
    title: 'Title', notes: 'Notes', start: 'Start', end: 'End', allDay: 'All day', location: 'Location', category: 'Category', reminder: 'Reminder',
    minutesBefore: 'minutes before', search: 'Search…', today: 'Today', tomorrow: 'Tomorrow', month: 'Month', week: 'Week', workWeek: 'Work week', day: 'Day', agenda: 'Agenda',
    newEvent: 'New event', event: 'Event', noItems: 'No items', confirmDelete: 'Really delete?', name: 'Name', list: 'List',
    newPlan: 'New plan', newBucket: 'New bucket', addCard: 'Add task', progress: 'Progress', notStarted: 'Not started', inProgress: 'In progress',
    assignee: 'Assigned to', labels: 'Labels', board: 'Board', charts: 'Charts', plans: 'Plans', bucket: 'Bucket', checklist: 'Checklist', addItem: 'Add item', noPlan: 'Create a plan to get started.',
    newProject: 'New project', taskName: 'Task name', duration: 'Duration', days: 'days', finish: 'Finish', predecessors: 'Predecessors', resources: 'Resources', percentDone: '% complete',
    addRow: 'Add task', indent: 'Indent', outdent: 'Outdent', milestone: 'Milestone', projectStart: 'Project start', noProject: 'Create a project to get started.', moveUp: 'Move up', moveDown: 'Move down', criticalPath: 'Critical path', zoom: 'Zoom',
    language: 'Language', theme: 'Theme', light: 'Light', dark: 'Dark', system: 'System', weekStart: 'First day of week', monday: 'Monday', sunday: 'Sunday',
    data: 'Data', exportData: 'Export data (JSON)', importData: 'Import data (JSON)', exportIcs: 'Export calendar (iCalendar .ics)', importIcs: 'Import calendar (iCalendar .ics)', imported: 'Import finished', exported: 'Export finished',
    about: 'About TaskSpace', aboutText: 'Calendar, appointments, tasks and project management in one app.',
    workHours: 'Working hours', upcoming: 'Upcoming', tasksDueToday: 'Due today', eventsToday: 'Today\'s events', goodMorning: 'Good morning', goodDay: 'Good afternoon', goodEvening: 'Good evening',
    catNone: 'None', catBlue: 'Blue', catGreen: 'Green', catRed: 'Red', catPurple: 'Purple', catOrange: 'Orange', catYellow: 'Yellow', overview: 'Overview', total: 'Total', untitled: 'Untitled', defaultList: 'Tasks', defaultBucket: 'To do', convertToTask: 'Copy to tasks'
  },
  fr: {
    // Additions in 1.0.2: task sorting, multiple calendars, application menu
    manual: 'Manuel', calendars: 'Calendriers', newCalendar: 'Nouveau calendrier', allCalendars: 'Tous les calendriers', color: 'Couleur', targetCalendar: 'Calendrier cible', newCalendarFromFile: 'Nouveau calendrier depuis le fichier', defaultCalendar: 'Mon calendrier', showHide: 'Afficher / masquer', calendarRequired: 'Au moins un calendrier doit être conservé.', menuFile: 'Fichier', menuEdit: 'Édition', menuView: 'Affichage', menuWindow: 'Fenêtre', menuHelp: 'Aide', newTask: 'Nouvelle tâche', undo: 'Annuler', redo: 'Rétablir', cut: 'Couper', copy: 'Copier', paste: 'Coller', selectAll: 'Tout sélectionner', reload: 'Recharger', toggleDevTools: 'Outils de développement', resetZoom: 'Taille réelle', zoomIn: 'Zoom avant', zoomOut: 'Zoom arrière', toggleFullscreen: 'Plein écran', minimize: 'Réduire', closeWindow: 'Fermer la fenêtre', quit: 'Quitter TaskSpace', hide: 'Masquer TaskSpace', hideOthers: 'Masquer les autres', unhide: 'Tout afficher', services: 'Services', front: 'Tout ramener au premier plan', windowZoom: 'Zoom',
    _name: 'Français',
    myDay: 'Ma journée', tasks: 'Tâches', calendar: 'Calendrier', planner: 'Planificateur', projects: 'Projets', settings: 'Paramètres',
    important: 'Important', planned: 'Planifié', allTasks: 'Toutes les tâches', completed: 'Terminé', lists: 'Listes', newList: 'Nouvelle liste',
    addTask: 'Ajouter une tâche', addStep: 'Ajouter une étape', steps: 'Étapes', addToMyDay: 'Ajouter à Ma journée', removeFromMyDay: 'Retirer de Ma journée',
    repeat: 'Répéter', none: 'Aucun', daily: 'Tous les jours', weekly: 'Toutes les semaines', monthly: 'Tous les mois', yearly: 'Tous les ans',
    showCompleted: 'Afficher les terminées', hideCompleted: 'Masquer les terminées', due: 'Échéance', overdue: 'En retard', priority: 'Priorité', low: 'Basse', normal: 'Normale', high: 'Haute', urgent: 'Urgente',
    new: 'Nouveau', save: 'Enregistrer', cancel: 'Annuler', delete: 'Supprimer', edit: 'Modifier', close: 'Fermer', rename: 'Renommer',
    title: 'Titre', notes: 'Notes', start: 'Début', end: 'Fin', allDay: 'Toute la journée', location: 'Lieu', category: 'Catégorie', reminder: 'Rappel',
    minutesBefore: 'minutes avant', search: 'Rechercher…', today: 'Aujourd\'hui', tomorrow: 'Demain', month: 'Mois', week: 'Semaine', workWeek: 'Semaine de travail', day: 'Jour', agenda: 'Agenda',
    newEvent: 'Nouvel événement', event: 'Événement', noItems: 'Aucun élément', confirmDelete: 'Vraiment supprimer ?', name: 'Nom', list: 'Liste',
    newPlan: 'Nouveau plan', newBucket: 'Nouveau compartiment', addCard: 'Ajouter une tâche', progress: 'Progression', notStarted: 'Non démarré', inProgress: 'En cours',
    assignee: 'Attribué à', labels: 'Étiquettes', board: 'Tableau', charts: 'Graphiques', plans: 'Plans', bucket: 'Compartiment', checklist: 'Liste de contrôle', addItem: 'Ajouter un élément', noPlan: 'Créez un plan pour commencer.',
    newProject: 'Nouveau projet', taskName: 'Nom de la tâche', duration: 'Durée', days: 'jours', finish: 'Fin', predecessors: 'Prédécesseurs', resources: 'Ressources', percentDone: '% achevé',
    addRow: 'Ajouter une tâche', indent: 'Abaisser', outdent: 'Hausser', milestone: 'Jalon', projectStart: 'Début du projet', noProject: 'Créez un projet pour commencer.', moveUp: 'Monter', moveDown: 'Descendre', criticalPath: 'Chemin critique', zoom: 'Zoom',
    language: 'Langue', theme: 'Thème', light: 'Clair', dark: 'Sombre', system: 'Système', weekStart: 'Premier jour de la semaine', monday: 'Lundi', sunday: 'Dimanche',
    data: 'Données', exportData: 'Exporter les données (JSON)', importData: 'Importer des données (JSON)', exportIcs: 'Exporter le calendrier (iCalendar .ics)', importIcs: 'Importer un calendrier (iCalendar .ics)', imported: 'Importation terminée', exported: 'Exportation terminée',
    about: 'À propos de TaskSpace', aboutText: 'Calendrier, rendez-vous, tâches et gestion de projet dans une seule application.',
    workHours: 'Heures de travail', upcoming: 'À venir', tasksDueToday: 'À faire aujourd\'hui', eventsToday: 'Événements du jour', goodMorning: 'Bonjour', goodDay: 'Bon après-midi', goodEvening: 'Bonsoir',
    catNone: 'Aucune', catBlue: 'Bleu', catGreen: 'Vert', catRed: 'Rouge', catPurple: 'Violet', catOrange: 'Orange', catYellow: 'Jaune', overview: 'Vue d\'ensemble', total: 'Total', untitled: 'Sans titre', defaultList: 'Tâches', defaultBucket: 'À faire', convertToTask: 'Copier dans les tâches'
  },
  nl: {
    // Additions in 1.0.2: task sorting, multiple calendars, application menu
    manual: 'Handmatig', calendars: 'Agenda\'s', newCalendar: 'Nieuwe agenda', allCalendars: 'Alle agenda\'s', color: 'Kleur', targetCalendar: 'Doelagenda', newCalendarFromFile: 'Nieuwe agenda uit bestand', defaultCalendar: 'Mijn agenda', showHide: 'Tonen / verbergen', calendarRequired: 'Er moet minstens één agenda overblijven.', menuFile: 'Bestand', menuEdit: 'Bewerken', menuView: 'Beeld', menuWindow: 'Venster', menuHelp: 'Help', newTask: 'Nieuwe taak', undo: 'Ongedaan maken', redo: 'Opnieuw', cut: 'Knippen', copy: 'Kopiëren', paste: 'Plakken', selectAll: 'Alles selecteren', reload: 'Opnieuw laden', toggleDevTools: 'Ontwikkelaarstools', resetZoom: 'Werkelijke grootte', zoomIn: 'Inzoomen', zoomOut: 'Uitzoomen', toggleFullscreen: 'Volledig scherm', minimize: 'Minimaliseren', closeWindow: 'Venster sluiten', quit: 'TaskSpace afsluiten', hide: 'TaskSpace verbergen', hideOthers: 'Andere verbergen', unhide: 'Alles tonen', services: 'Diensten', front: 'Alles naar voren', windowZoom: 'Zoomen',
    _name: 'Nederlands',
    myDay: 'Mijn dag', tasks: 'Taken', calendar: 'Agenda', planner: 'Planner', projects: 'Projecten', settings: 'Instellingen',
    important: 'Belangrijk', planned: 'Gepland', allTasks: 'Alle taken', completed: 'Voltooid', lists: 'Lijsten', newList: 'Nieuwe lijst',
    addTask: 'Taak toevoegen', addStep: 'Stap toevoegen', steps: 'Stappen', addToMyDay: 'Toevoegen aan Mijn dag', removeFromMyDay: 'Verwijderen uit Mijn dag',
    repeat: 'Herhalen', none: 'Geen', daily: 'Dagelijks', weekly: 'Wekelijks', monthly: 'Maandelijks', yearly: 'Jaarlijks',
    showCompleted: 'Voltooide tonen', hideCompleted: 'Voltooide verbergen', due: 'Vervaldatum', overdue: 'Verlopen', priority: 'Prioriteit', low: 'Laag', normal: 'Normaal', high: 'Hoog', urgent: 'Dringend',
    new: 'Nieuw', save: 'Opslaan', cancel: 'Annuleren', delete: 'Verwijderen', edit: 'Bewerken', close: 'Sluiten', rename: 'Naam wijzigen',
    title: 'Titel', notes: 'Notities', start: 'Begin', end: 'Einde', allDay: 'Hele dag', location: 'Locatie', category: 'Categorie', reminder: 'Herinnering',
    minutesBefore: 'minuten van tevoren', search: 'Zoeken…', today: 'Vandaag', tomorrow: 'Morgen', month: 'Maand', week: 'Week', workWeek: 'Werkweek', day: 'Dag', agenda: 'Agendalijst',
    newEvent: 'Nieuwe afspraak', event: 'Afspraak', noItems: 'Geen items', confirmDelete: 'Echt verwijderen?', name: 'Naam', list: 'Lijst',
    newPlan: 'Nieuw plan', newBucket: 'Nieuwe bucket', addCard: 'Taak toevoegen', progress: 'Voortgang', notStarted: 'Niet gestart', inProgress: 'Bezig',
    assignee: 'Toegewezen aan', labels: 'Labels', board: 'Bord', charts: 'Grafieken', plans: 'Plannen', bucket: 'Bucket', checklist: 'Controlelijst', addItem: 'Item toevoegen', noPlan: 'Maak een plan om te beginnen.',
    newProject: 'Nieuw project', taskName: 'Taaknaam', duration: 'Duur', days: 'dagen', finish: 'Einde', predecessors: 'Voorgangers', resources: 'Resources', percentDone: '% voltooid',
    addRow: 'Taak toevoegen', indent: 'Inspringen', outdent: 'Uitspringen', milestone: 'Mijlpaal', projectStart: 'Projectbegin', noProject: 'Maak een project om te beginnen.', moveUp: 'Omhoog', moveDown: 'Omlaag', criticalPath: 'Kritiek pad', zoom: 'Zoom',
    language: 'Taal', theme: 'Thema', light: 'Licht', dark: 'Donker', system: 'Systeem', weekStart: 'Eerste dag van de week', monday: 'Maandag', sunday: 'Zondag',
    data: 'Gegevens', exportData: 'Gegevens exporteren (JSON)', importData: 'Gegevens importeren (JSON)', exportIcs: 'Agenda exporteren (iCalendar .ics)', importIcs: 'Agenda importeren (iCalendar .ics)', imported: 'Import voltooid', exported: 'Export voltooid',
    about: 'Over TaskSpace', aboutText: 'Agenda, afspraken, taken en projectbeheer in één app.',
    workHours: 'Werktijd', upcoming: 'Binnenkort', tasksDueToday: 'Vandaag te doen', eventsToday: 'Afspraken vandaag', goodMorning: 'Goedemorgen', goodDay: 'Goedemiddag', goodEvening: 'Goedenavond',
    catNone: 'Geen', catBlue: 'Blauw', catGreen: 'Groen', catRed: 'Rood', catPurple: 'Paars', catOrange: 'Oranje', catYellow: 'Geel', overview: 'Overzicht', total: 'Totaal', untitled: 'Zonder titel', defaultList: 'Taken', defaultBucket: 'Te doen', convertToTask: 'Naar taken kopiëren'
  }
};
/** BCP-47 locale per language, used for date and time formatting. */
const LOCALES = { de: 'de-DE', en: 'en-GB', fr: 'fr-FR', nl: 'nl-NL' };
/** The active language code; set at start-up and in the settings. */
let LANG = 'de';
/**
 * Translates a key into the active language.
 * Falls back to English, and finally to the key itself, so a missing
 * translation is visible but never breaks the user interface.
 */
function t(key) { return (I18N[LANG] && I18N[LANG][key]) || I18N.en[key] || key; }

// Make the translations available to the Electron main process as well (it
// builds the native application menu). In the renderer `module` does not
// exist, so this line is skipped there.
if (typeof module !== 'undefined') module.exports = { I18N, LOCALES };
