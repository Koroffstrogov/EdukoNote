import { useMemo } from "react";
import { SpeedResultState } from "../components/exercise/ExerciseStates";
import { ExercisePageLayout } from "../components/exercise/ExercisePageLayout";
import { NoteExerciseView } from "../components/exercise/NoteExerciseView";
import { ReadingZoneControl } from "../components/exercise/ReadingZoneControl";
import { AppButton } from "../components/ui/AppButton";
import { CLEF_LABELS } from "../domain/notes";
import { getReviewNotes, type QuizMode } from "../domain/quiz";
import { useNoteExerciseSession } from "../hooks/useNoteExerciseSession";
import { useProgress } from "../hooks/useProgress";
import { useSettings } from "../hooks/useSettings";
import { usePracticeDays } from "../hooks/usePracticeDays";
import { PracticeReward } from "../components/progress/PracticeReward";
import "../theme/journey.css";
import { ResultPage } from "./ResultPage";
import { PianoExercisePage } from "./PianoExercisePage";

export function ExercisePage() {
  const mode = useMemo(() => readModeFromUrl(), []);

  if (mode === "piano") {
    return <PianoExercisePage />;
  }

  return <NoteExercisePage mode={mode} />;
}

function NoteExercisePage({ mode }: { mode: QuizMode }) {
  const { progress, activeClef, recordNoteAnswer, recordRecentNote, storageAvailable } = useProgress();
  const { settings, updateReadingZone } = useSettings();
  const practice = usePracticeDays();
  const activeReadingZone = settings.readingZones[activeClef];
  const session = useNoteExerciseSession({
    mode,
    progress,
    activeClef,
    activeReadingZone,
    recordNoteAnswer,
    recordRecentNote,
    onChallengeComplete: (answers, id) => practice.completeSeries({ id, score: answers.filter((answer) => answer.isCorrect).length, total: answers.length }),
  });
  const reviewNotes = mode === "review"
    ? getReviewNotes(session.question.note.clef, progress, session.questionReadingZone)
    : [];

  if (mode === "challenge" && session.challengeFinished) {
    return <ResultPage answers={session.answers} onRestart={session.restartChallenge} readingZone={session.questionReadingZone} recordNoteAnswer={recordNoteAnswer} reward={<PracticeReward summary={practice.summary} total={10} perfect={session.answers.every((answer) => answer.isCorrect)} storageAvailable={practice.storageAvailable && storageAvailable} />} />;
  }

  if (mode === "speed" && session.speedFailure) {
    return (
      <SpeedResultState
        score={session.speedScore}
        failure={session.speedFailure}
        onRestart={session.restartSpeed}
      />
    );
  }

  if (mode === "speed" && session.speedPaused) {
    return (
      <ExercisePageLayout eyebrow={`Vitesse · ${CLEF_LABELS[session.question.note.clef]}`} title="Une petite pause" className="journey-page">
        <section className="journey-card">
          <p>Le chrono est en pause. Tu reprends la même note avec le temps qui te restait.</p>
          <AppButton tone="plum" autoFocus onClick={session.resumeSpeed}>Reprendre la série</AppButton>
        </section>
      </ExercisePageLayout>
    );
  }

  return (
    <NoteExerciseView
      mode={mode}
      activeClef={session.question.note.clef}
      activeReadingZone={mode === "training" || mode === "review" ? activeReadingZone : session.questionReadingZone}
      readingZoneControl={mode === "training" || mode === "review" ? (
        <ReadingZoneControl
          mode={mode}
          activeClef={activeClef}
          value={activeReadingZone}
          onSelect={(readingZone) => updateReadingZone(activeClef, readingZone)}
        />
      ) : undefined}
      readingZonePending={(mode === "training" || mode === "review") && session.questionReadingZone !== activeReadingZone}
      emptyReview={mode === "review" && reviewNotes.length === 0 && session.selectedAnswerLabel === null}
      question={session.question}
      selectedAnswerLabel={session.selectedAnswerLabel}
      questionNumber={session.questionNumber}
      speedScore={session.speedScore}
      speedTimeLeftMs={session.speedTimeLeftMs}
      onAnswer={session.selectAnswer}
      onNextQuestion={session.nextQuestion}
    />
  );
}

function readModeFromUrl(): QuizMode | "piano" {
  const mode = new URLSearchParams(window.location.search).get("mode");

  if (mode === "piano") {
    return mode;
  }

  if (mode === "challenge" || mode === "review" || mode === "speed") {
    return mode;
  }

  return "training";
}
