// The retrieval eval's data: a small library of saves as the reader would have
// left them, and the keyword queries Ask noor's model sends to search_saves
// ("1-4 distinctive keywords, not a sentence"), each with the saves it must find.
//
// Query kinds, because each fails differently:
//   exact    the words are in the save
//   spoken   the words are only in what was said in the video
//   synonym  same meaning, different words: full-text search's known blind spot
//   typo     misspelled: also a blind spot, the case for trigram matching

export type Save = {
  key: string;
  door: "do" | "know";
  title: string;
  action?: string;
  caption: string;
  transcript?: string;
  note?: string;
  summary: string;
  tags: string[];
};

export const SAVES: Save[] = [
  { key: "chevening", door: "do", title: "Chevening Scholarship 2027/28", action: "Apply for the Chevening Scholarship", caption: "Chevening Scholarships are open. Fully funded master's in the UK. Apply at chevening.org.", summary: "A fully funded UK master's you can apply for now.", tags: ["scholarship", "study", "uk"] },
  { key: "daad", door: "do", title: "DAAD EPOS scholarship in Germany", action: "Apply for the DAAD EPOS scholarship", caption: "Study a development-related master's in Germany with DAAD EPOS. Monthly stipend plus travel.", summary: "German government funding for a master's degree.", tags: ["scholarship", "study", "germany"] },
  { key: "mastercard", door: "do", title: "Mastercard Foundation Scholars Program", action: "Apply for the Mastercard Foundation Scholars Program", caption: "Mastercard Foundation Scholars Program is open for African students. Link in bio.", summary: "Full scholarships for young Africans at partner universities.", tags: ["scholarship", "africa"] },
  { key: "lloyds", door: "do", title: "Lloyds Bank Software Engineering Apprenticeship", action: "Apply for the Lloyds software engineering apprenticeship", caption: "Lloyds Banking Group is paying apprentices £27,400 a year to train in software engineering with a funded degree.", summary: "A paid route into software engineering with a degree included.", tags: ["career", "tech", "uk"] },
  { key: "andela", door: "do", title: "Andela AI engineering track", action: "Join the Andela AI engineering talent pool", caption: "Andela is vetting developers for RAG, evals and forward-deployed engineering roles.", summary: "A route to remote AI engineering contracts.", tags: ["career", "ai", "remote"] },
  { key: "salary", door: "do", title: "How to negotiate your first salary", action: "Prepare a number before the salary call", caption: "Watch till the end 😭", transcript: "When they ask for your expected salary, never give the first number low. Anchor high, then go quiet and let them respond. Ask about the full package, not just base.", summary: "A simple script for salary conversations.", tags: ["career", "money"] },
  { key: "wallsits", door: "do", title: "Wall sits for stronger quads", action: "Do 3 sets of wall sits on leg day", caption: "Three sets of wall sits, 45 seconds each. Your quads will burn.", summary: "A no-equipment leg exercise.", tags: ["fitness", "legs"] },
  { key: "stretch", door: "do", title: "5-minute morning stretch", action: "Do the 5-minute morning stretch daily", caption: "This 5-minute morning stretch fixed my lower back pain.", summary: "A short daily routine for back pain.", tags: ["fitness", "health"] },
  { key: "squats", door: "do", title: "Goblet squat form fixes", action: "Practise goblet squats with a slow descent", caption: "Stop rushing your squats.", transcript: "Hold the dumbbell at your chest, sit between your heels, and take three seconds on the way down. Keep your knees tracking over your toes.", summary: "Form cues for safer squats.", tags: ["fitness", "legs"] },
  { key: "kalakuta", door: "do", title: "Kalakuta Café, Lekki", action: "Try Kalakuta Café in Lekki", caption: "New brunch spot in Lekki. Their pancakes are unreal.", summary: "A brunch café worth a visit.", tags: ["food", "lagos"] },
  { key: "suya", door: "do", title: "Glover Court suya", action: "Try the suya at Glover Court", caption: "Best suya in Ikoyi, Glover Court. Get the ram.", summary: "A well-known suya spot.", tags: ["food", "lagos"] },
  { key: "jollof", door: "do", title: "Smoky party jollof rice", action: "Cook smoky party jollof this weekend", caption: "The secret to party jollof is letting the bottom burn a little.", summary: "A recipe for smoky jollof rice.", tags: ["food", "recipe"] },
  { key: "pgindex", door: "do", title: "Postgres indexing mistakes", action: "Audit the composite index order in the items table", caption: "3 Postgres indexing mistakes: low-cardinality columns, composite index order, missing partial indexes.", summary: "Why queries get slow and how indexes fix them.", tags: ["tech", "database"] },
  { key: "pgvector", door: "do", title: "RAG on Postgres with pgvector", action: "Add pgvector hybrid search to Noor", caption: "You don't need a vector database. pgvector plus full-text search plus reciprocal rank fusion.", summary: "Hybrid retrieval on the Postgres you already run.", tags: ["tech", "ai", "database"] },
  { key: "rsc", door: "know", title: "React Server Components explained", caption: "Server components render on the server and send no JavaScript for themselves.", summary: "What server components are and why they matter.", tags: ["tech", "react"] },
  { key: "dockercompose", door: "do", title: "Docker Compose for local Postgres", action: "Move local Postgres into Docker Compose", caption: "One docker-compose.yml for Postgres, Redis and your API. Never install Postgres by hand again.", summary: "A reproducible local dev setup.", tags: ["tech", "devops"] },
  { key: "evals", door: "do", title: "Write evals before prompts", action: "Write a 20-question eval set for Noor", caption: "Hot take: your first LLM commit should be an eval set, not a prompt.", transcript: "Start with twenty real questions and the answers you expect. Every prompt change, rerun them. If you can't measure it, you're guessing.", summary: "Why measurement comes before prompt tweaking.", tags: ["tech", "ai"] },
  { key: "spaced", door: "do", title: "Recall practice over rereading", action: "Test yourself before rereading your notes", caption: "From a podcast: recall beats rereading.", summary: "A study technique backed by research.", tags: ["study", "learning"] },
  { key: "passport", door: "do", title: "Renew passport", action: "Renew passport before 20 January", caption: "Renew my passport before 20 January 2027, the form is on the immigration portal.", summary: "Passport renewal with a deadline.", tags: ["personal", "travel"] },
  { key: "dentist", door: "do", title: "Dentist appointment", action: "Go to the dentist appointment", caption: "Dentist appointment 9 Dec at 10am, Reddington Hospital.", summary: "An upcoming dental appointment.", tags: ["personal", "health"] },
  { key: "mumbday", door: "do", title: "Mum's birthday", action: "Call mum on her birthday", caption: "Call mum on her birthday, 18 December.", summary: "A family birthday to remember.", tags: ["personal", "family"] },
  { key: "electricity", door: "do", title: "Electricity bill", action: "Pay the electricity bill", caption: "Pay the electricity bill by Friday.", summary: "A bill with a deadline.", tags: ["personal", "money"] },
  { key: "dollaraccount", door: "do", title: "Receive USD as a Nigerian freelancer", action: "Open a USD virtual account for client payments", caption: "PayPal won't let you receive money in Nigeria.", transcript: "Use a virtual dollar account like Grey or Raenest, or get paid through Payoneer or Deel. Withdraw to naira only when the rate is good.", summary: "How to get paid in dollars from Nigeria.", tags: ["money", "career", "remote"] },
  { key: "savings", door: "do", title: "Pay yourself first", action: "Automate a 20% transfer to savings on payday", caption: "Move 20% to savings the day salary lands, before you spend anything.", summary: "A simple savings rule.", tags: ["money"] },
  { key: "tarkwa", door: "do", title: "Tarkwa Bay beach trip", action: "Plan a Tarkwa Bay trip", caption: "Tarkwa Bay: take a boat from the jetty, bring cash, go early.", summary: "A beach day plan near Lagos.", tags: ["travel", "lagos"] },
  { key: "visa", door: "do", title: "UK visa appointment checklist", action: "Book the UK visa biometrics appointment", caption: "UK student visa checklist: CAS, bank statements for 28 days, TB test, then biometrics.", summary: "Documents needed for a UK student visa.", tags: ["travel", "uk", "study"] },
  { key: "burnaboy", door: "know", title: "Burna Boy live at the O2", caption: "Burna Boy sold out the O2 again. The energy was crazy.", summary: "Concert highlights.", tags: ["music"] },
  { key: "afrobeats", door: "know", title: "How Afrobeats went global", caption: "A short history of how Afrobeats took over the charts.", transcript: "From Fela's Afrobeat to Wizkid and Davido, streaming and the diaspora turned a Lagos sound into a global genre.", summary: "The story of Afrobeats' rise.", tags: ["music", "culture"] },
  { key: "cbn", door: "know", title: "CBN holds interest rate", caption: "The Central Bank of Nigeria holds its benchmark interest rate at 27.5%.", summary: "Monetary policy news.", tags: ["news", "money"] },
  { key: "superagles", door: "know", title: "Super Eagles beat Black Stars", caption: "Super Eagles 2–1 Black Stars in Uyo.", summary: "Football result.", tags: ["sports"] },
  { key: "enums", door: "know", title: "TypeScript enums are a mistake", caption: "Hot take: TypeScript enums were a mistake. Use union types.", summary: "An opinion on TypeScript enums.", tags: ["tech", "typescript"] },
  { key: "quote", door: "know", title: "Discipline quote", caption: "Discipline is choosing between what you want now and what you want most.", summary: "A motivational quote.", tags: ["motivation"] },
  { key: "sleep", door: "do", title: "Sleep before exams", action: "Sleep 8 hours before the exam", caption: "Pulling an all-nighter before an exam makes recall worse.", transcript: "Your brain consolidates memory during deep sleep. Sleep eight hours the night before and you'll remember more than if you crammed.", summary: "Why sleep beats cramming.", tags: ["study", "health"] },
  { key: "coldemail", door: "do", title: "Cold email that gets replies", action: "Send three cold emails to AI startup founders", caption: "My cold email template got me 4 interviews.", transcript: "Keep it under a hundred words. Lead with something you built that's relevant to them, link the demo, and ask one small question.", summary: "A short cold outreach template for jobs.", tags: ["career"] },
  { key: "resume", door: "do", title: "One-page resume for AI roles", action: "Rewrite the CV with metrics for each project", caption: "Your resume should show what you built, how you measured it, and who used it.", summary: "How to frame projects on a CV.", tags: ["career"] },
  { key: "superteam", door: "do", title: "Superteam Earn bounties", action: "Submit to two Superteam Earn bounties", caption: "Nigerian devs earned six figures on Superteam bounties this year.", summary: "Paid crypto bounties open to Nigerians.", tags: ["career", "money", "crypto"] },
  { key: "plantain", door: "do", title: "Air fryer plantain", action: "Make air fryer dodo", caption: "Dodo in the air fryer: 200 degrees, 12 minutes, flip halfway.", summary: "An easy plantain recipe.", tags: ["food", "recipe"] },
  { key: "meditation", door: "do", title: "Box breathing", action: "Try box breathing before presentations", caption: "Breathe in 4, hold 4, out 4, hold 4. Calms nerves in a minute.", summary: "A quick calming technique.", tags: ["health"] },
  { key: "gsoc", door: "do", title: "Google Summer of Code 2027", action: "Pick a GSoC organisation and start contributing", caption: "GSoC 2027 contributor applications open in March. Start picking an organisation now.", summary: "A paid open-source program for students.", tags: ["career", "opensource"] },
  { key: "linkedin", door: "do", title: "LinkedIn headline formula", action: "Rewrite the LinkedIn headline", caption: "Role + what you build + proof. 'AI engineer building agents for paying clients.'", summary: "A headline that recruiters search for.", tags: ["career"] },
];

export type Query = { q: string; kind: "exact" | "spoken" | "synonym" | "typo"; gold: string[] };

export const QUERIES: Query[] = [
  { q: "chevening", kind: "exact", gold: ["chevening"] },
  { q: "lloyds apprenticeship", kind: "exact", gold: ["lloyds"] },
  { q: "kalakuta", kind: "exact", gold: ["kalakuta"] },
  { q: "pgvector", kind: "exact", gold: ["pgvector"] },
  { q: "passport", kind: "exact", gold: ["passport"] },
  { q: "docker compose", kind: "exact", gold: ["dockercompose"] },
  { q: "suya", kind: "exact", gold: ["suya"] },
  { q: "wall sits", kind: "exact", gold: ["wallsits"] },
  { q: "mastercard foundation", kind: "exact", gold: ["mastercard"] },
  { q: "dentist", kind: "exact", gold: ["dentist"] },

  { q: "anchor high", kind: "spoken", gold: ["salary"] },
  { q: "dumbbell heels", kind: "spoken", gold: ["squats"] },
  { q: "Grey Raenest Payoneer", kind: "spoken", gold: ["dollaraccount"] },
  { q: "twenty questions measure", kind: "spoken", gold: ["evals"] },
  { q: "deep sleep memory", kind: "spoken", gold: ["sleep"] },
  { q: "Fela Wizkid Davido", kind: "spoken", gold: ["afrobeats"] },

  { q: "job", kind: "synonym", gold: ["lloyds", "andela"] },
  { q: "leg workout", kind: "synonym", gold: ["wallsits", "squats"] },
  { q: "restaurant", kind: "synonym", gold: ["kalakuta", "suya"] },
  { q: "study abroad funding", kind: "synonym", gold: ["chevening", "daad", "mastercard"] },
  { q: "foreign currency", kind: "synonym", gold: ["dollaraccount"] },
  { q: "stress relief", kind: "synonym", gold: ["meditation"] },
  { q: "nigeria national team", kind: "synonym", gold: ["superagles"] },
  { q: "budget", kind: "synonym", gold: ["savings"] },

  { q: "chevning", kind: "typo", gold: ["chevening"] },
  { q: "kalakutta", kind: "typo", gold: ["kalakuta"] },
  { q: "pasport", kind: "typo", gold: ["passport"] },
  { q: "apprentiship", kind: "typo", gold: ["lloyds"] },
  { q: "jolof", kind: "typo", gold: ["jollof"] },
  { q: "postgress index", kind: "typo", gold: ["pgindex"] },
];
