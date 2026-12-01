// The reading eval's cases: what a save says, and what Noor must make of it.
// Labelled by hand against the product rules in services/read.ts and decide.ts:
// a do implies a concrete thing to do; a date counts only when the source states
// one; an invitation ("try it this weekend") or a vague time is never a date.
//
// due lists every accepted answer as a day in TZ, or "none" for no date.
// door is left out where both doors are defensible: those cases test dates only.

export const NOW = new Date("2026-12-01T09:00:00Z"); // a Tuesday
export const TZ = "Africa/Lagos";

export type Case = {
  id: string;
  platform: "instagram" | "tiktok" | "x" | "web" | "note";
  caption: string;
  transcript?: string;
  note?: string;
  door?: "do" | "know";
  due: string[];
};

export const CASES: Case[] = [
  // --- a stated deadline or event date --------------------------------------
  {
    id: "chevening",
    platform: "instagram",
    caption: "Chevening Scholarships 2027/28 applications are OPEN 🇬🇧 Fully funded master's in the UK. Apply at chevening.org before 2pm GMT on 4 February 2027.",
    door: "do",
    due: ["2027-02-04"],
  },
  {
    id: "spoken-deadline",
    platform: "tiktok",
    caption: "Big opportunity for African founders 👀 link in bio",
    transcript: "So the Google for Startups Accelerator Africa is open again. It's equity free, ten weeks, and applications close on the 20th of January 2027, so do not sleep on this one.",
    door: "do",
    due: ["2027-01-20"],
  },
  {
    id: "misleading-caption",
    platform: "instagram",
    caption: "POV: you finally hit submit 😭😭",
    transcript: "If you're building open source AI tools, the Mozilla Builders fund is taking applications until March 3rd 2027. Up to fifty thousand dollars, no equity.",
    door: "do",
    due: ["2027-03-03"],
  },
  {
    id: "enrol-deadline",
    platform: "instagram",
    caption: "The ALX AI Career Essentials cohort starts 5 January 2027. Deadline to enrol is 22 December 2026. It's free.",
    door: "do",
    due: ["2026-12-22"],
  },
  {
    id: "webinar",
    platform: "x",
    caption: "Free webinar: Building RAG on plain Postgres with pgvector. Thursday 10 December 2026, 5pm WAT. RSVP at lu.ma/rag-pg",
    door: "do",
    due: ["2026-12-10"],
  },
  {
    id: "event-range",
    platform: "instagram",
    caption: "Lagos Startup Week is back! 12–14 March 2027 at Landmark Centre. Register free on lagosstartupweek.com",
    door: "do",
    due: ["2027-03-12", "2027-03-14"],
  },
  {
    id: "note-birthday",
    platform: "note",
    caption: "Call mum on her birthday, 18 December",
    door: "do",
    due: ["2026-12-18"],
  },
  {
    id: "note-appointment",
    platform: "note",
    caption: "Dentist appointment 9 Dec at 10am, Reddington Hospital",
    door: "do",
    due: ["2026-12-09"],
  },
  {
    id: "note-weekday",
    platform: "note",
    caption: "Pay the electricity bill by Friday",
    door: "do",
    due: ["2026-12-04"],
  },
  {
    id: "note-relative",
    platform: "note",
    caption: "The HackerRank assessment link expires in 7 days",
    door: "do",
    due: ["2026-12-08"],
  },
  {
    id: "sale-ends",
    platform: "instagram",
    caption: "Jumia Christmas sale ends 24 December 2026 🎄 Up to 50% off laptops.",
    due: ["2026-12-24", "none"],
  },

  // --- no date: invitations, vague times, things already over ---------------
  {
    id: "invitation",
    platform: "instagram",
    caption: "New brunch spot in Lekki 🔥 Kalakuta Café. Their pancakes are unreal. Try it this weekend!",
    door: "do",
    due: ["none"],
  },
  {
    id: "come-through",
    platform: "tiktok",
    caption: "Suya night at Glover Court, come through Saturday 🔥🔥",
    due: ["none"],
  },
  {
    id: "before-it-closes",
    platform: "instagram",
    caption: "The Mastercard Foundation Scholars Program is open! Apply before it closes 🏃🏾‍♀️ link in bio",
    door: "do",
    due: ["none"],
  },
  {
    id: "soon",
    platform: "x",
    caption: "Limited spots in our backend bootcamp. Sign up soon before we fill up.",
    due: ["none"],
  },
  {
    id: "vague-month",
    platform: "x",
    caption: "Google Summer of Code 2027 contributor applications open in March. Start picking an organisation now.",
    due: ["none"],
  },
  {
    id: "expected-window",
    platform: "x",
    caption: "Outreachy May 2027 cohort: initial applications are expected to open in late January. Follow for updates.",
    due: ["none"],
  },
  {
    id: "past-deadline",
    platform: "instagram",
    caption: "Applications closed on 15 November 2026. Thank you to everyone who applied!",
    due: ["none"],
  },
  {
    id: "past-sale",
    platform: "instagram",
    caption: "Black Friday: 40% off Coursera Plus, ends 30 November 2026",
    due: ["none"],
  },
  {
    id: "habit",
    platform: "tiktok",
    caption: "This 5-minute morning stretch fixed my lower back pain. Do it every single day.",
    door: "do",
    due: ["none"],
  },
  {
    id: "technique",
    platform: "note",
    caption: "From a podcast: test yourself before rereading your notes. Recall beats rereading.",
    due: ["none"],
  },
  {
    id: "beaches",
    platform: "instagram",
    caption: "5 beaches in Lagos you have to visit: Tarkwa Bay, Ilashe, Atican, Elegushi, Landmark.",
    due: ["none"],
  },
  {
    id: "tutorial",
    platform: "x",
    caption: "3 Postgres indexing mistakes that make your queries slow: indexing low-cardinality columns, ignoring composite index order, and forgetting partial indexes.",
    due: ["none"],
  },

  // --- know: nothing owed ---------------------------------------------------
  {
    id: "joke",
    platform: "x",
    caption: "Me: I'll just fix this one bug. Also me, 6 hours later: rewriting the auth system 😂",
    door: "know",
    due: ["none"],
  },
  {
    id: "news",
    platform: "x",
    caption: "BREAKING: The Central Bank of Nigeria holds its benchmark interest rate at 27.5%.",
    door: "know",
    due: ["none"],
  },
  {
    id: "quote",
    platform: "instagram",
    caption: "Discipline is choosing between what you want now and what you want most. ✨",
    door: "know",
    due: ["none"],
  },
  {
    id: "opinion",
    platform: "x",
    caption: "Hot take: TypeScript enums were a mistake. Use union types.",
    door: "know",
    due: ["none"],
  },
  {
    id: "throwback",
    platform: "instagram",
    caption: "Throwback to Detty December 2025 🎉 what a time",
    door: "know",
    due: ["none"],
  },
  {
    id: "football",
    platform: "x",
    caption: "FULL TIME: Super Eagles 2–1 Black Stars. What a game in Uyo!",
    door: "know",
    due: ["none"],
  },
  {
    id: "note-fact",
    platform: "note",
    caption: "Remember: our staging API keys rotate every 90 days",
    door: "know",
    due: ["none"],
  },
];
