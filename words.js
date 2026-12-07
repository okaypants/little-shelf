// All the wording in Book Section, grouped by screen.
// Change the text between the quotes. Leave a line as '' to show nothing there.
// Theme names and notes are at the bottom.

const W = {
  appName: "Book Section",

  // ---- Shelf (front page) ----
  tagline: "A library catalogue",
  emptyTitle: "Your shelf is empty",
  emptyText: "Add a book, scan a barcode, or load sample books. You can remove the samples later.",
  emptyAdd: "+ Add a book",
  emptySamples: "Load sample books",
  sampleOne: "sample book",
  sampleMany: "sample books",
  removeSamples: "Remove samples",
  filtersHint: "A book must match every filter you choose.",
  noMatchTitle: "Nothing matches",
  noMatchText: "Try fewer filters or a shorter search.",
  goneFilter: "Gone from the shelf",

  savedPhone: "Saved on this phone",
  savedBackupDue: "Saved on this phone. Last backup over a month ago.",

  // ---- Book page and edit form ----
  dupe: "Already on your shelf",
  scanTitle: "Scan books",
  scanAim: "Point at the barcode that starts with 978. Keep going, book after book.",
  scanAs: "Add as",
  scanOther: "Type an ISBN or use a photo",
  scanPhoto: "Use a photo",
  scanDone: "Done",
  scanLooking: "Looking it up…",
  scanNotIsbn: "That's the price barcode. Try the one next to it.",
  scanNotBook: "Not a book barcode",
  scanAsJournal: "Add as a journal",
  scanUnknownJ: "Unknown journal",
  scanNeedHintJ: "Saved with its barcode. Add the name later.",
  scanIssueNo: "Issue no.",
  scanAgain: "Already scanned that one.",
  scanNoCamera: "The camera isn't available. Allow camera access, or type the ISBN below.",
  scanUnknown: "Unknown book",
  scanNeedHint: "Saved with its ISBN. Fill it in later.",
  scanAnother: "Add another copy",
  scanEdit: "Edit",
  scanUndo: "Undo",
  scanCountOne: "book added",
  scanCountMany: "books added",
  needOne: "scanned book needs details",
  needMany: "scanned books need details",
  needFill: "Fill in",
  needFoundOne: "Found the details for a scanned book",
  needFoundMany: "scanned books filled in",
  moreDetails: "More details",
  calBrowse: "All reading themes",
  calInSeason: "In season",
  calInSeasonIn: "In season in",
  calOnShelf: "on your shelf",
  calNoneShelf: "none on your shelf yet",
  calAddTheme: "+ Add a theme for this month",
  calChangeTheme: "Change theme",
  calRemoveTheme: "No theme",
  calReadThis: "Read this month",
  calUseTheme: "Use for",
  zine: "Zine",
  stickersBtn: "Stickers",
  needTitle: "Add a title",
  returnedBtn: "Returned",
  returnedToast: "Returned: ",
  saved: "Saved",
  moreNone: "",
  notesPh: "Notes",
  lendNotePh: "",
  stickersHint: "Stickers come from the details: Short read (150 pages or fewer), Signed, Inscribed, 1st printing, Zine, Partway (set aside), Duplicate and Donor (the worse copy), and Reread me (top of your ranking).",
  contentsHint: "Contents are searchable.",
  wherePh: "e.g. hall shelf",
  boughtAtPh: "Shop, place or person",
  condNotesPh: "",

  secLabel: "Section",
  genreLabel: "Genre",
  formLabel: "Form",
  notSet: "Not set",
  genrePh: "Pick below or type your own",
  lccLabel: "Library of Congress number",
  sortSection: "By section",
  sortLibrary: "Library order",
  heartOn: "♥ Heart it",
  heartOff: "Remove heart",

  transLabel: "Translated by",
  transBy: "Translated by",
  transFrom: "from the",
  olangLabel: "Original language",
  olangPh: "e.g. German",
  olangFilter: "Translated from",
  otitleLabel: "Original title",
  aboutLabel: "About",
  aboutPh: "e.g. Hegel; Phenomenology of Spirit",
  aboutHint: "People or books this one is about. Separate with semicolons.",
  aboutHead: "About",
  writtenOn: "Written about this book",
  personBy: "By",
  personAbout: "About",
  personTrans: "Translated",
  personNone: "Nothing on your shelf yet.",
  quotesHead: "Quotes",
  quoteAdd: "+ Add a quote",
  quotePh: "The passage",
  quotePage: "Page",
  quoteSave: "Save quote",
  quoteDel: "Delete quote",
  quoteGone: "Quote deleted",
  languages: ["German", "French", "Japanese", "Chinese", "Sanskrit", "Pali", "Ancient Greek", "Latin", "Russian", "Spanish", "Italian", "Korean", "Arabic", "Hebrew", "Portuguese", "Polish"],

  tagsHint: "Tap to pick. Tags you add join your list.",
  tagsSuggest: "Suggest tags",
  tagsLooking: "Looking…",
  tagsFound: "Added # suggested tags. Tap any to remove.",
  tagsNone: "No suggestions found",
  tagsMore: "More",
  tagNewPh: "New tag",
  tagAdd: "Add",
  tagDidYouMean: "Did you mean",
  tagAddNew: "Add",
  tagAddNewTail: "to your tags?",
  tagPlaces: "Places found:",

  tmTitle: "Your tags",
  tmHint: "Tap a tag to rename or remove it. Renaming to a tag you already have merges them.",
  tmUnused: "Not on any book",
  tmLooksLike: "looks like",
  tmMerge: "Merge",
  tmOnBooks: "On # books",
  tmRename: "Name",
  tmRenameHint: "Changes it on every book.",
  tmSave: "Save",
  tmRemove: "Remove from your list",
  tmRemoveUsed: "Remove from your list and # books",
  tmRemoved: "Removed #",

  discardAsk: "Close without saving your changes?",
  discardKeep: "Keep editing",
  discardYes: "Discard",
  draftFound: "Unsaved book: #",
  draftRestore: "Restore",
  draftUntitled: "untitled",

  removeFromShelf: "Remove from shelf",
  backOnShelf: "Back on my shelf",
  deleteCompletely: "Delete completely",
  selectSeveral: "Select several…",

  // ---- Removing a book ----
  leaveHint: "It stays in your history and ranking.",
  leaveNote: "To whom, or where (optional)",
  leaveNotePh: "",

  // ---- Covers ----
  coverHint: "Choose a cover or take a photo.",
  coverPlain: "Use a plain cover",
  coverSnap: "Take a photo",

  // ---- Lists ----
  listsNone: "No lists yet.",
  listsEmptyText: "A list keeps books in the order you choose.",
  listEmpty: "No books in this list yet.",
  listNotePh: "Note",

  // ---- Calendar ----
  stackTitle: "From your shelf",
  stackNone: "Nothing on your shelf matches yet.",
  pickIntro: "Picks books",
  pickTagged: "tagged",
  pickSticker: "with the sticker",
  pickPages: "over # pages",
  pickOr: "or",
  themeTagsHint: "Books with any of these tags show up here.",
  calTagline: "Monthly themes and your year in books",
  calFoot: "",
  allThemesHint: "Tap a theme to see matching books.",
  goalChange: "Change goal",
  goalSet: "Set a yearly goal",
  goalHint: "Optional.",
  goalMet: "Goal reached.",
  goalNotYet: "",

  // ---- Year in review ----
  yirCardKicker: "Year in review",
  yirCardSub: "",
  yirPopTitle: "Year in review",
  yirPopAsk: " last year.",
  yirEmpty: "Books marked read with a finished date appear here.",
  yirBooks: "Books read",
  yirMoods: "Moods by month",
  yirAwards: "Highlights",
  yirTheme: "Most common theme",
  yirPlaces: "Settings",

  // ---- Ranking ----
  rankIntro: "Top: books you loved and still think about. Middle: books that faded. Bottom: least favourites you still think about. Books no longer on your shelf stay here.",
  rankNone: "Nothing ranked yet. Finished books can be placed here.",
  rankRest: "Place them",
  rankRestTail: ".",
  rankAskTitle: "Which did you love more?",
  rankAskHint: "Higher: loved and still on your mind. Lower: disliked but still on your mind.",
  rankSame: "About the same",
  rankToScroll: "Place by scrolling",
  rankScrollTitle: "Where does it go?",
  rankToAsk: "Compare two at a time",
  rankPut: "Put it here",
  rankFirst: "No. 1",
  rankBands: ["Loved", "Middle", "Least favourite"],

  // ---- Share my shelf ----
  shareTitleDefault: "My shelf",
  shareHint: "Makes a page friends can open on a phone to browse your books and see what they can borrow. They can't change anything. It's a snapshot, so make a new one to update it.",
  shareSaved: "Shelf page saved.",
};

// ---- Calendar: the theme for each month (January first): [name, note] ----
const MONTH_THEME_WORDS = [
  ["Long books for long nights", ""],  // January
  ["Love and letters", ""],  // February
  ["Unfinished books", ""],  // March
  ["Poetry month", ""],  // April
  ["Short stories", ""],  // May
  ["Pride month", ""],  // June
  ["Travel", ""],  // July
  ["In translation", ""],  // August
  ["Back to school", ""],  // September
  ["Spooky season", ""],  // October
  ["Novellas in November", ""],  // November
  ["Winter novellas", ""],  // December
];

// ---- Calendar: the theme library: id: [name, note] ----
const THEME_WORDS = {
  "winter": ["Winter", ""],
  "spring": ["Spring", ""],
  "summer": ["Summer", ""],
  "autumn": ["Autumn", ""],
  "longnights": ["Long books for long nights", ""],
  "cabin": ["Late winter", ""],
  "tidy": ["Shelf clear-out", ""],
  "twenty": ["20 Books of Summer", ""],
  "bigsummer": ["A long summer book", ""],
  "darkac": ["Dark academia", ""],
  "rip": ["Readers Imbibing Peril", ""],
  "prize": ["Prize season", ""],
  "japanuary": ["Japanuary", ""],
  "bhm": ["Black History Month", ""],
  "whm": ["Women’s History Month", ""],
  "ireland": ["Reading Ireland Month", ""],
  "poetrymonth": ["National Poetry Month", ""],
  "shortstory": ["Short Story Month", ""],
  "aapi": ["Asian American and Pacific Islander Heritage Month", ""],
  "pride": ["Pride Month", ""],
  "paris": ["Paris in July", ""],
  "wit": ["Women in Translation Month", ""],
  "hhm": ["Hispanic Heritage Month", ""],
  "bhmuk": ["Black History Month (UK)", ""],
  "spooky": ["Spooky season", ""],
  "novnov": ["Novellas in November", ""],
  "nonfic": ["Nonfiction November", ""],
  "german": ["German Literature Month", ""],
  "scifi": ["Sci-Fi Month", ""],
  "aus": ["AusReading Month", ""],
  "nahm": ["Native American Heritage Month", ""],
  "winternov": ["Winter novellas", ""],
  "newyear": ["New year rereads", ""],
  "valentine": ["Valentine’s Day", ""],
  "wbd": ["World Book Day (UK and Ireland)", ""],
  "iwd": ["International Women’s Day", ""],
  "poetryday": ["World Poetry Day", ""],
  "earth": ["Earth Day", ""],
  "shakes": ["Shakespeare week", ""],
  "indie": ["Independent Bookstore Day", ""],
  "mayday": ["May Day", ""],
  "bloomsday": ["Bloomsday", ""],
  "juneteenth": ["Juneteenth", ""],
  "midsummer": ["Midsummer", ""],
  "banned": ["Banned Books Week", ""],
  "nobel": ["Nobel week", ""],
  "halloween": ["Halloween week", ""],
  "solstice": ["Winter solstice", ""],
  "ghosts": ["Christmas ghost stories", ""],
  "pre-bloom": ["Before Bloomsday", ""],
  "pre-hall": ["Countdown to Halloween", ""],
  "pre-xmas": ["Advent reading", ""],
  "pre-school": ["Before term starts", ""],
  "pre-booker": ["Before the Booker shortlist", ""],
  "pre-holiday": ["Holiday reading", ""],
  "pre-shakes": ["Before Shakespeare’s birthday", ""],
  "pre-novnov": ["Before Novellas in November", ""],
  "pre-val": ["Before Valentine’s", ""],
  "short": ["Short books", ""],
  "comfort": ["Comfort rereads", ""],
  "finish": ["Unfinished books", ""],
  "passon": ["Pass it on", ""],
  "doorstop": ["Doorstoppers", ""],
  "translated": ["In translation", ""],
  "rainy": ["Rainy day", ""],
  "teach": ["Teach this", ""],
};

// ---- Sections, genres and forms (bookshop style) ----
// Sections show in this order. Genres are suggestions; you can always type your own.
const CATEGORIES = {
  Fiction: {
    genres: ['Literary', 'Classics', 'Historical', 'Crime and mystery', 'Thriller', 'Science fiction', 'Fantasy', 'Horror', 'Romance', 'Humour', 'Young adult', 'Children’s'],
    forms: ['Novel', 'Novella', 'Short stories', 'Graphic novel'],
  },
  Nonfiction: {
    genres: ['Memoir', 'Biography', 'History', 'Essays', 'Politics and society', 'Philosophy', 'Religion', 'Nature', 'Science', 'Art', 'Music and film', 'Food', 'Travel', 'Writing and language', 'Education'],
    forms: ['Essays', 'Letters and diaries', 'Graphic', 'Anthology'],
  },
  Poetry: {
    genres: ['Collection', 'Selected or collected', 'Anthology', 'Long poem'],
    forms: [],
  },
  Drama: {
    genres: ['Play', 'Screenplay'],
    forms: [],
  },
};

// ---- Your tag list ----
// The starting list of tags to pick from. Tags you add in the app are kept on your phone
// and join these. Edit freely: a tag here shows up as a choice even if no book uses it yet.
const TAGS = {
  theme: ['ambition', 'art', 'belonging', 'betrayal', 'childhood', 'class', 'coming of age', 'colonialism', 'consciousness', 'death', 'desire', 'ethics', 'faith', 'family', 'freedom', 'friendship', 'gender', 'grief', 'home', 'identity', 'justice', 'labor', 'language', 'loneliness', 'love', 'madness', 'memory', 'migration', 'money', 'nature', 'politics', 'power', 'queerness', 'race', 'redemption', 'solitude', 'time', 'violence', 'war', 'work'],
  setting: ['city', 'small town', 'countryside', 'island', 'seaside', 'farm', 'school', 'university', 'big house', 'ancient world', 'medieval', '19th century', '20th century', 'wartime', 'the future'],
  mood: ['bleak', 'challenging', 'cozy', 'dark', 'dreamy', 'eerie', 'funny', 'hopeful', 'intense', 'lyrical', 'meditative', 'melancholy', 'odd', 'playful', 'quiet', 'romantic', 'slow', 'tender', 'unsettling', 'wintry'],
  other: ['book club', 'teach this', 'gift idea', 'recommended to me'],
};

// Words that mean the same tag. Left side is folded into the right side.
const TAG_ALIASES = {
  'cosy': 'cozy', 'humour': 'funny', 'humor': 'funny', 'comic': 'funny', 'labour': 'labor', 'fall': 'autumn',
  'coming-of-age': 'coming of age', 'lgbtq': 'queerness', 'lgbt': 'queerness', 'queer': 'queerness',
  'religion': 'faith', 'spirituality': 'faith', 'mourning': 'grief', 'loss': 'grief', 'immigration': 'migration',
  'emigration': 'migration', 'exile': 'migration', 'creepy': 'eerie', 'spooky': 'eerie', 'sad': 'melancholy',
  'meditation': 'meditative', 'contemplative': 'meditative', 'difficult': 'challenging', 'dense': 'challenging',
  'whimsical': 'playful', 'heartwarming': 'tender', 'gentle': 'tender', 'disturbing': 'unsettling',
};
