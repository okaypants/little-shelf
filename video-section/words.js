// All the wording in Video Section, grouped by screen.
// Change the text between the quotes. Leave a line as '' to show nothing there.

const W = {
  appName: "Video Section",

  // ---- Shelf (front page) ----
  searchPh: "Title, director, actor, tag…",
  tabShelf: "On the shelf",
  tabWatched: "Watched",
  tabWant: "Want to see",
  emptyTitle: "Nothing here yet",
  emptyText: "Add a film, scan the barcode on a case, or load a few sample films. You can remove the samples later.",
  emptyAdd: "+ Add a film",
  emptySamples: "Load sample films",
  emptyWatched: "Films you watch show up here, whether you own them or not.",
  emptyWant: "Films you'd like to see. Add one with + and choose Want to see.",
  sampleMany: "sample films",
  removeSamples: "Remove samples",
  filtersHint: "A film must match every filter you choose.",
  noMatchTitle: "Nothing matches",
  noMatchText: "Try fewer filters or a shorter search.",
  goneFilter: "Gone from the shelf",
  notYet: "Not yet",
  seen: "Seen",

  // ---- Adding a film ----
  addTitle: "Add a film",
  addFind: "Find the film",
  addFindPh: "Type a title",
  addFindHint: "Pick a match to fill in the details and cover, or skip it and type them yourself.",
  addManual: "Type it in myself",
  addHow: "This film is",
  addOwn: "On my shelf",
  addSeen: "Watched, don't own it",
  addWant: "Want to see",
  dupe: "Already in your video section",
  needTitle: "Add a title",
  saved: "Saved",
  lookFail: "Couldn't reach the film search. You can type the details in.",
  lookNone: "No matches. Try a shorter title, or type it in yourself.",

  // ---- Film page and edit form ----
  statusShelf: "On the shelf",
  statusWatched: "Watched",
  statusWant: "Want to see",
  watchedBtn: "I watched it",
  noteBtn: "Add a note or sticker",
  heartOn: "Heart it",
  heartOff: "Remove heart",
  yourCopy: "Your copy",
  yourCopies: "Your copies",
  anotherCopy: "+ Another copy",
  anotherCopyHint: "e.g. the old DVD too",
  addCopy: "+ Add your copy",
  timesWatched: "Times you watched it",
  noWatches: "",
  inLists: "In your lists",
  history: "History",
  notesPh: "Notes",
  castPh: "Names, separated by commas",
  wherePh: "e.g. living room, top shelf",
  boughtAtPh: "Shop, place or person",
  editionPh: "e.g. 2012 restoration, steelbook",
  extrasPh: "e.g. booklet, commentary, poster",
  condNotePh: "",
  stickersHint: "Short and Slipcover are added automatically.",
  returnedBtn: "Returned",
  returnedToast: "Returned: ",
  lendTitle: "Lend it",
  lendTo: "Lent to",
  lendToPh: "Name",
  removeFromShelf: "Remove from shelf",
  backOnShelf: "Back on my shelf",
  deleteCompletely: "Delete completely",
  selectSeveral: "Select several…",

  // tags
  tagsHint: "Tap to pick. Tags you add join your list.",
  tagNewPh: "New tag",
  tagAdd: "Add",

  // never lose a form
  discardAsk: "Close without saving your changes?",
  discardKeep: "Keep editing",
  discardYes: "Discard",
  draftFound: "Unsaved film: #",
  draftRestore: "Restore",
  draftUntitled: "untitled",

  // ---- Box sets ----
  boxAddLink: "Adding a box set?",
  boxAdd: "Add a box set",
  boxEdit: "Box set",
  boxName: "Box set name",
  boxNamePh: "e.g. Three Colours Trilogy",
  boxFilms: "Films in this set",
  boxAddFilm: "Add a film",
  boxAddMore: "+ Add films to this set",
  boxHint: "Search for each film in the set and tap it to add it.",
  boxTyped: "Add “#” as typed",
  boxCopy: "The set itself",
  boxNot: "This isn't a box set",
  boxSave: "Save box set",
  boxNeedName: "Give the set a name",
  boxNeedFilm: "Add at least one film",
  boxSaved: "Box set added: #",
  boxSets: "Box sets",
  boxPart: "Part of a box set",
  boxSeeAll: "See all # films",
  boxLeave: "The whole set left (# films)",

  // ---- Logging a watch ----
  watchTitle: "When did you watch it?",
  watchWhere: "Where",
  watchWherePh: "e.g. the Film Forum",
  watchWith: "With",
  watchWithPh: "Names (optional)",
  watchCopy: "Which copy",
  watchNote: "Note",
  watchNotePh: "",
  watchPlaces: ["Home", "Cinema", "Festival", "A friend's", "Travelling"],
  watchSaved: "Watched",
  watchDelete: "Delete this watch",

  // ---- Removing a film ----
  leaveHint: "It stays in your watch history and ranking, just off the shelf.",
  leaveWhich: "Which copy left?",
  leaveNote: "To whom, or where (optional)",
  leaveNotePh: "e.g. swapped for the 4K",
  leaveReplaced: "Add the new copy",
  leaveDelete: "Delete it completely (added by mistake)",
  leaveCopyGone: "Copy removed",

  // ---- Covers ----
  coverTitle: "Choose a cover",
  coverSearchPh: "Search for a cover",
  coverSnap: "Take a photo of the case",
  coverUpload: "Upload",
  coverPlain: "Use a plain cover",
  coverLoose: "Covers without a format are still shown.",
  coverLabelPh: "Label, e.g. Criterion, Arrow",
  coverNone: "No covers found. Try a shorter search, or take a photo.",

  // ---- Scan ----
  scanTitle: "Scan a film",
  scanHint: "Point your camera at the barcode on the back of the case.",
  scanType: "Or type the barcode number",
  scanPhoto: "Use a photo instead",
  scanNoCam: "The camera isn't available. Allow camera access, or use a photo or type the number.",
  scanLooking: "Looking it up…",
  scanNotFound: "Barcode # isn't in the free lookup. Type the title below, or tap Adding a box set. The barcode is kept, so next time it's recognised.",

  // ---- Lists ----
  listsTitle: "Lists",
  listsNone: "No lists yet.",
  listsEmptyText: "A list keeps films in the order you choose.",
  listNew: "+ New list",
  listNamePh: "e.g. Winter double bills",
  listEmpty: "No films in this list yet.",
  listNotePh: "Note",
  listAdd: "Add to a list",
  listAdded: "Added to ",

  // ---- Calendar ----
  calTitle: "Calendar",
  calNone: "Nothing logged this month.",
  calSometime: "Sometime this month",
  calCount1: "film this month",
  calCountN: "films this month",

  // ---- Ranking ----
  rankTitle: "Stays with me",
  rankIntro: "An order of what stays with you. Near the top: the ones you still think about. Near the bottom: the ones that still bug you.",
  rankBands: ["Still with me", "Faded", "Still bugs me"],
  rankEmpty: "Films you watch can be placed here.",
  rankRest: "Place them now",
  rankAskTitle: "Which stays with you more?",
  rankAskHint: "Pick one. A few of these and it finds its spot.",
  rankSame: "About the same",
  rankScrollTitle: "Where does it go?",
  rankPut: "Put it here",
  rankToAsk: "Help me decide instead",
  rankToScroll: "Scroll to place it instead",
  rankFirst: "First in your ranking",
  rankMove: "Move",
  rankNotNow: "Not now",

  // ---- Settings ----
  menuTitle: "Backup",
  backupTitle: "Backup",
  backupText: "Everything is saved on this phone. Save a backup file now and then and keep it somewhere safe.",
  backupSave: "Save a backup file",
  backupRestore: "Restore from a backup file",
  backupDone: "Backup saved",
  restored: " films restored",
  helperTitle: "Barcode lookup helper",
  helperText: "Paste the address of your lookup helper here so scans can find discs and box sets.",
  helperSaved: "Lookup helper saved",
  helperOff: "Lookup helper removed",
  helperBad: "That address should start with https://",
  helperDown: "The lookup helper didn't answer.",
  badBackup: "That doesn't look like a backup",
  savedPhone: "Saved on this phone",
};

// Suggestions shown under the fields. Anything can be typed instead.
const FORMATS = ["4K", "Blu-ray", "DVD", "VHS", "Digital", "Other"];
const KINDS = ["Feature", "Documentary", "Short", "Animation", "Series"];
const LABELS = ["Criterion", "Arrow", "Eureka", "BFI", "Kino Lorber", "Radiance", "Indicator", "Second Sight", "Vinegar Syndrome", "Severin", "Janus", "Studio release"];
const REGIONS = { "4K": ["Region free"], "Blu-ray": ["A", "B", "C", "Region free"], "DVD": ["1", "2", "3", "4", "Region free"], "VHS": ["NTSC", "PAL"] };
const CONDITION = ["Like new", "Good", "Worn", "Damaged"];
const PARTS = [["disc", "Disc"], ["case", "Case"], ["booklet", "Booklet and inserts"]];
const STICKERS = ["Rewatch me", "Partway", "Box set", "Duplicate", "Donor"];
const TAG_GROUPS = [["genre", "Genre", "noir, melodrama, horror"], ["theme", "Themes", "grief, labor, found family"], ["setting", "Setting", "Hong Kong, 1960s, small town"], ["mood", "Mood", "slow, wintry, angry"], ["other", "Other tags", "double bill, teach this, gift idea"]];
// The starting list of tags to pick from. Tags you add in the app are kept on your phone
// and join these. A tag here shows up as a choice even if no film uses it yet.
const TAGS = {
  genre: ["drama", "comedy", "romance", "melodrama", "thriller", "noir", "horror", "science fiction", "fantasy", "western", "musical", "war", "crime", "mystery", "road movie", "coming of age", "avant-garde", "documentary", "animation", "silent"],
  theme: ["love", "grief", "family", "friendship", "memory", "class", "work", "faith", "desire", "identity", "migration", "childhood", "power", "loneliness", "justice", "food", "art", "time"],
  setting: ["city", "small town", "countryside", "seaside", "desert", "island", "road", "school", "big house", "wartime", "the future", "the past"],
  mood: ["slow", "funny", "tender", "bleak", "dreamy", "eerie", "intense", "warm", "strange", "romantic", "melancholy", "playful", "unsettling", "wintry", "cozy"],
  other: ["double bill", "teach this", "gift idea", "recommended to me", "comfort watch"],
};

const LEFT = { gave: "Gave away", sold: "Sold", donated: "Donated", swapped: "Swapped", replaced: "Replaced it", kept: "Never came back", died: "Disc died", lost: "Lost" };
