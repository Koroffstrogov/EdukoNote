import type { Clef, NoteId, ReadingZone } from "../domain/notes";
import type { ReactNode } from "react";
import { NOTE_CHALLENGE_LENGTH, type ChallengeAnswer } from "../domain/quiz";
import { NoteSeriesResult } from "../components/exercise/NoteSeriesResult";

export type ResultPageProps = {
  answers: ChallengeAnswer[];
  onRestart: () => void;
  readingZone: ReadingZone;
  recordNoteAnswer: (noteId: NoteId, isCorrect: boolean, clef: Clef) => void;
  reward?: ReactNode;
};

export function ResultPage({ answers, onRestart, readingZone, recordNoteAnswer, reward }: ResultPageProps) {
  const score = answers.filter((answer) => answer.isCorrect).length;

  return (
    <NoteSeriesResult
      eyebrow="Défi notes terminé"
      score={score}
      total={NOTE_CHALLENGE_LENGTH}
      resultStates={answers.map((answer) => answer.isCorrect)}
      itemLabel={{ singular: "note trouvée", plural: "notes trouvées" }}
      reviewTitle="Notes à rejouer"
      answers={answers}
      readingZone={readingZone}
      recordNoteAnswer={recordNoteAnswer}
      onRestart={onRestart}
      reward={reward}
    />
  );
}
