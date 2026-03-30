export type Difficulty = "Easy" | "Medium" | "Hard";
export type ProgressLevel = "Beginner" | "Intermediate" | "Advanced";

export interface Word {
  word: string;
  meaning: string;
  example: string;
  difficulty: Difficulty;
}

export interface Topic {
  id: string;
  title: string;
  words: Word[];
  createdBy?: string;
}

export interface UserProfile {
  uid: string;
  name: string;
  avatar: string;
  wallet: number;
  level: ProgressLevel;
  streak: number;
  lastLogin: string;
  accuracy: number;
  totalWordsLearned: number;
}

export interface WordProgress {
  userId: string;
  word: string;
  correctCount: number;
  incorrectCount: number;
  lastAttempt: string;
}
