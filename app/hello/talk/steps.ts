// The four questions, shared by both onboarding modes.
// name → purpose → focus → the one thing. docs/copy.md.

export type Step = {
  key: "name" | "purpose" | "focus" | "oneThing";
  line: (name: string) => string;
  placeholder: string;
  /** tapping writes into the input; a shortcut past typing, not a choice */
  chips: string[];
  /** starters leave the cursor mid-sentence for the user to finish */
  starters?: boolean;
};

export const STEPS: Step[] = [
  {
    key: "name",
    line: () =>
      "Hi. I'm noor. I'm where things stop getting lost. What should I call you?",
    placeholder: "Type your answer",
    chips: [],
  },
  {
    key: "purpose",
    line: (n) => `Okay, ${n || "you"}. What do you want me to do for you?`,
    placeholder: "Tap what fits, or say it your way",
    chips: [
      "Never miss a deadline",
      "Stop losing links",
      "Remember what I read",
      "Keep track of my applications",
      "Get the gist without watching",
      "Hold my appointments",
    ],
  },
  {
    key: "focus",
    line: () => "What's taking up most of your head right now?",
    placeholder: "Tap a few, or type your own",
    chips: [
      "School",
      "Job hunting",
      "Scholarships",
      "My career",
      "A side project",
      "Exams",
      "Visas & travel",
      "Health",
      "Money",
      "Family",
    ],
  },
  {
    key: "oneThing",
    line: () => "Last one. What's the one thing you're scared of forgetting?",
    placeholder: "Something with a date, if you have one",
    starters: true,
    chips: [
      "The ___ scholarship, closes ",
      "My application to ___, due ",
      "___ exam on ",
      "Visa appointment on ",
      "___ due on ",
    ],
  },
];

export type Answers = Record<string, string>;
