// The command registry. One entry per thing you can explicitly ask for.
//
// Why this exists: without it, `classify()` has to infer from your wording
// whether "chevening deadline" is a question or a thing to save. Inference is
// right most of the time, and the times it is wrong are exactly the times it
// matters — a missed deadline or an answer when you wanted a save. A command
// states the intent, and the pipeline stops guessing.
//
// Adding a command is one entry here plus one branch in Home's `respond()`.

export type Intent = "capture" | "query" | "remind";

export type CommandId = "photo" | "link" | "remind" | "ask";

export type Command = {
  id: CommandId;
  label: string;
  hint: string;
  /** what the composer sends when this command is armed */
  intent?: Intent;
  /** opens the file picker instead of arming a mode */
  photo?: boolean;
  placeholder: string;
};

export const COMMANDS: Command[] = [
  {
    id: "photo",
    label: "Add a screenshot",
    hint: "Read an image for me",
    photo: true,
    placeholder: "Message noor",
  },
  {
    id: "link",
    label: "Save a link",
    hint: "Keep it and read it for you",
    intent: "capture",
    placeholder: "Paste the link, and why you're saving it",
  },
  {
    id: "remind",
    label: "Remind me",
    hint: "Put it on the calendar",
    intent: "remind",
    placeholder: "What, and when?",
  },
  {
    id: "ask",
    label: "Ask my memory",
    hint: "Search everything you've saved",
    intent: "query",
    placeholder: "What are you looking for?",
  },
];

export function commandById(id: CommandId): Command {
  return COMMANDS.find((c) => c.id === id)!;
}
