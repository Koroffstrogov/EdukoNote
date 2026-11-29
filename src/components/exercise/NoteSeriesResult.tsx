import { useState } from "react";
import { noteName } from "../../domain/noteMastery";
import { ANSWER_LABELS, getNoteById, type AnswerLabel, type Clef, type NoteId, type ReadingZone } from "../../domain/notes";
import { getNotesToReview, type ChallengeAnswer, type QuizQuestion } from "../../domain/quiz";
import { ChallengeResultView, type ChallengeResultViewProps } from "./ChallengeResultView";
import { NoteExerciseView } from "./NoteExerciseView";

type Props = Omit<ChallengeResultViewProps, "reviewItems" | "onReview"> & {
  answers: ChallengeAnswer[];
  readingZone: ReadingZone;
  recordNoteAnswer: (noteId: NoteId, isCorrect: boolean, clef: Clef) => void;
};

export function NoteSeriesResult({ answers, readingZone, recordNoteAnswer, ...result }: Props) {
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const [selectedLabel, setSelectedLabel] = useState<AnswerLabel | null>(null);
  const missedIds = [...new Set(getNotesToReview(answers).map(({ noteId }) => noteId))];
  const currentId = reviewIndex === null ? undefined : missedIds[reviewIndex];

  function closeReview() {
    setReviewIndex(null);
    setSelectedLabel(null);
  }

  if (currentId !== undefined && reviewIndex !== null) {
    const note = getNoteById(currentId);
    const questionNumber = reviewIndex + 1;
    const question: QuizQuestion = {
      id: `review-${questionNumber}-${note.id}`,
      questionIndex: questionNumber,
      note,
      choices: [...ANSWER_LABELS],
    };

    return <NoteExerciseView
      mode="challenge"
      seriesTitle="Revoir mes notes"
      seriesLength={missedIds.length}
      finalActionLabel="Terminer la révision"
      activeClef={note.clef}
      activeReadingZone={readingZone}
      question={question}
      selectedAnswerLabel={selectedLabel}
      questionNumber={questionNumber}
      speedScore={0}
      speedTimeLeftMs={0}
      onExit={closeReview}
      onAnswer={(label) => {
        if (selectedLabel !== null) return;
        setSelectedLabel(label);
        recordNoteAnswer(note.id, label === note.answerLabel, note.clef);
      }}
      onNextQuestion={() => {
        if (selectedLabel === null) return;
        if (questionNumber === missedIds.length) {
          closeReview();
        } else {
          setReviewIndex(questionNumber);
          setSelectedLabel(null);
        }
      }}
    />;
  }

  return <ChallengeResultView {...result}
    reviewItems={missedIds.map((id) => noteName(getNoteById(id)))}
    onReview={() => setReviewIndex(0)}
  />;
}
