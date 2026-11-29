import { ZxcvbnFactory } from "@zxcvbn-ts/core";
import { adjacencyGraphs, dictionary } from "@zxcvbn-ts/language-common";

const zxcvbn = new ZxcvbnFactory({
  dictionary,
  graphs: adjacencyGraphs,
  useLevenshteinDistance: true,
});

/** zxcvbn score from 0 (very weak) to 4 (very strong). */
export function passwordScore(password: string, userInputs: string[] = []): number {
  return zxcvbn.check(password, userInputs).score;
}

export function isStrongPassword(password: string, userInputs: string[] = []): boolean {
  return passwordScore(password, userInputs) >= 2;
}
