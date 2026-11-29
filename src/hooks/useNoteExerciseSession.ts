import { useCallback, useEffect, useRef, useState } from "react";
import { getNotesForClefAndReadingZone, type AnswerLabel, type Clef, type NoteId, type ReadingZone } from "../domain/notes";
import {
  NOTE_CHALLENGE_LENGTH,
  generateNextQuestion,
  getQuestionPool,
  type ChallengeAnswer,
  type QuizMode,
  type QuizQuestion,
} from "../domain/quiz";
import type { ProgressState } from "../domain/progress";
import { getSpeedTimeLimitSeconds, type SpeedFailure } from "../domain/speed";
import { createNoteSessionId } from "./useJourneySession";

const SPEED_TIMER_TICK_MS = 100;

type UseNoteExerciseSessionOptions = {
  mode: QuizMode;
  progress: ProgressState;
  activeClef: Clef;
  activeReadingZone: ReadingZone;
  recordNoteAnswer: (noteId: NoteId, isCorrect: boolean, clef: Clef) => void;
  recordRecentNote: (noteId: NoteId, clef: Clef) => void;
  onChallengeComplete?: (answers: ChallengeAnswer[], sessionId: string) => void;
};

export function useNoteExerciseSession({
  mode,
  progress,
  activeClef,
  activeReadingZone,
  recordNoteAnswer,
  recordRecentNote,
  onChallengeComplete,
}: UseNoteExerciseSessionOptions) {
  const sessionIdRef = useRef<string>();
  if (!sessionIdRef.current) sessionIdRef.current = createNoteSessionId();
  const recentHistoryRef = useRef<NoteId[]>(
    mode === "speed" ? [] : progress.clefs[activeClef].recentHistory,
  );
  const questionIndexRef = useRef(1);
  const answeredRef = useRef(false);
  const fixedSeries = mode === "speed" || mode === "challenge";
  const speedDeadlineAtRef = useRef<number | null>(
    mode === "speed"
      ? Date.now() + secondsToMs(getSpeedTimeLimitSeconds(0))
      : null,
  );
  const pausedTimeLeftRef = useRef<number | null>(null);
  const [speedPaused, setSpeedPaused] = useState(false);
  const [question, setQuestion] = useState<QuizQuestion>(() =>
    generateQuestion(null, mode, recentHistoryRef.current, questionIndexRef.current),
  );
  const [selectedAnswerLabel, setSelectedAnswerLabel] = useState<AnswerLabel | null>(null);
  const [questionReadingZone, setQuestionReadingZone] = useState(activeReadingZone);
  const [questionNumber, setQuestionNumber] = useState(1);
  const [answers, setAnswers] = useState<ChallengeAnswer[]>([]);
  const [challengeFinished, setChallengeFinished] = useState(false);
  const [speedScore, setSpeedScore] = useState(0);
  const [speedFailure, setSpeedFailure] = useState<SpeedFailure | null>(null);
  const [speedTimeLeftMs, setSpeedTimeLeftMs] = useState(() =>
    secondsToMs(getSpeedTimeLimitSeconds(0)),
  );
  const finishSpeedFailure = useCallback(
    (reason: SpeedFailure["reason"], selectedLabel: AnswerLabel | null) => {
      recordNoteAnswer(question.note.id, false, question.note.clef);
      recordRecentNote(question.note.id, question.note.clef);
      setSpeedFailure({
        reason,
        noteId: question.note.id,
        correctLabel: question.note.answerLabel,
        selectedLabel,
      });
    },
    [question.note, recordNoteAnswer, recordRecentNote],
  );

  useEffect(() => {
    if (fixedSeries || answeredRef.current) return;
    const clefChanged = question.note.clef !== activeClef;
    if (!clefChanged && questionReadingZone === activeReadingZone) return;

    if (clefChanged) recentHistoryRef.current = progress.clefs[activeClef].recentHistory;
    const questionIndex = ++questionIndexRef.current;
    setQuestion(generateNextQuestion(
      clefChanged ? null : question,
      recentHistoryRef.current,
      getExercisePool(mode, activeClef, progress, activeReadingZone),
      mode,
      Math.random,
      questionIndex,
    ));
    setQuestionReadingZone(activeReadingZone);
  }, [activeReadingZone, activeClef, fixedSeries, mode, progress, question, questionReadingZone]);

  useEffect(() => {
    if (mode !== "speed" || speedFailure) {
      return undefined;
    }

    const timeLimitMs = secondsToMs(getSpeedTimeLimitSeconds(speedScore));
    answeredRef.current = false;
    if (pausedTimeLeftRef.current === null) {
      speedDeadlineAtRef.current = Date.now() + timeLimitMs;
    } else {
      pausedTimeLeftRef.current = timeLimitMs;
    }
    setSpeedTimeLeftMs(timeLimitMs);

    const pause = () => {
      const deadline = speedDeadlineAtRef.current;
      if (deadline === null) return;
      const remaining = answeredRef.current ? timeLimitMs : Math.max(0, deadline - Date.now());
      pausedTimeLeftRef.current = remaining;
      speedDeadlineAtRef.current = null;
      setSpeedTimeLeftMs(remaining);
      setSpeedPaused(true);
    };
    const pauseIfHidden = () => {
      if (document.visibilityState === "hidden") pause();
    };
    window.addEventListener("blur", pause);
    window.addEventListener("pagehide", pause);
    document.addEventListener("visibilitychange", pauseIfHidden);
    pauseIfHidden();

    const timerId = window.setInterval(() => {
      pauseIfHidden();
      const deadline = speedDeadlineAtRef.current;
      if (deadline === null || answeredRef.current) return;
      const timeLeftMs = Math.max(0, deadline - Date.now());

      setSpeedTimeLeftMs(timeLeftMs);

      if (timeLeftMs === 0) {
        answeredRef.current = true;
        finishSpeedFailure("timeout", null);
        window.clearInterval(timerId);
      }
    }, SPEED_TIMER_TICK_MS);

    return () => {
      window.clearInterval(timerId);
      window.removeEventListener("blur", pause);
      window.removeEventListener("pagehide", pause);
      document.removeEventListener("visibilitychange", pauseIfHidden);
      speedDeadlineAtRef.current = null;
    };
  }, [finishSpeedFailure, mode, question.id, speedFailure, speedScore]);

  function generateQuestion(
    previousQuestion: QuizQuestion | null,
    questionMode: QuizMode,
    recentHistory: NoteId[],
    questionIndex: number,
    clef = activeClef,
    zone = activeReadingZone,
  ) {
    return generateNextQuestion(
      previousQuestion,
      recentHistory,
      getExercisePool(questionMode, clef, progress, zone),
      questionMode,
      Math.random,
      questionIndex,
    );
  }

  function selectAnswer(answerLabel: AnswerLabel) {
    if (answeredRef.current || (mode === "speed" && (
      pausedTimeLeftRef.current !== null || document.visibilityState === "hidden"
    ))) {
      return;
    }

    if (
      mode === "speed" &&
      speedDeadlineAtRef.current !== null &&
      Date.now() >= speedDeadlineAtRef.current
    ) {
      answeredRef.current = true;
      finishSpeedFailure("timeout", null);
      return;
    }

    answeredRef.current = true;

    if (mode === "speed") {
      handleSpeedAnswer(answerLabel);
      return;
    }

    const isCorrect = answerLabel === question.note.answerLabel;

    setSelectedAnswerLabel(answerLabel);
    recordNoteAnswer(question.note.id, isCorrect, question.note.clef);

    if (mode === "challenge") {
      const completedAnswers = [
        ...answers,
        {
          questionNumber,
          noteId: question.note.id,
          noteLabel: question.note.answerLabel,
          selectedLabel: answerLabel,
          isCorrect,
        },
      ];
      setAnswers(completedAnswers);
      if (completedAnswers.length === NOTE_CHALLENGE_LENGTH) onChallengeComplete?.(completedAnswers, sessionIdRef.current!);
    }
  }

  function handleSpeedAnswer(answerLabel: AnswerLabel) {
    const isCorrect = answerLabel === question.note.answerLabel;

    if (!isCorrect) {
      finishSpeedFailure("incorrect", answerLabel);
      return;
    }

    recordNoteAnswer(question.note.id, true, question.note.clef);
    recordRecentNote(question.note.id, question.note.clef);

    const nextScore = speedScore + 1;
    const nextHistory = appendToRecentHistory(question.note.id);
    const nextQuestionIndex = questionIndexRef.current + 1;

    recentHistoryRef.current = nextHistory;
    questionIndexRef.current = nextQuestionIndex;
    setSpeedScore(nextScore);
    setQuestion((currentQuestion) =>
      generateQuestion(currentQuestion, "speed", nextHistory, nextQuestionIndex, question.note.clef, questionReadingZone),
    );
  }

  function nextQuestion() {
    if (!answeredRef.current || challengeFinished) return;
    recordRecentNote(question.note.id, question.note.clef);

    if (mode === "challenge" && questionNumber >= NOTE_CHALLENGE_LENGTH) {
      setChallengeFinished(true);
      return;
    }

    const clef = fixedSeries ? question.note.clef : activeClef;
    const zone = fixedSeries ? questionReadingZone : activeReadingZone;
    const nextHistory = clef === question.note.clef
      ? appendToRecentHistory(question.note.id)
      : progress.clefs[clef].recentHistory;
    const nextQuestionIndex = questionIndexRef.current + 1;

    recentHistoryRef.current = nextHistory;
    questionIndexRef.current = nextQuestionIndex;
    setQuestion((currentQuestion) =>
      generateQuestion(currentQuestion, mode, nextHistory, nextQuestionIndex, clef, zone),
    );
    setSelectedAnswerLabel(null);
    setQuestionReadingZone(zone);
    answeredRef.current = false;

    if (mode === "challenge") {
      setQuestionNumber((currentQuestionNumber) => currentQuestionNumber + 1);
    }
  }

  function restartChallenge() {
    sessionIdRef.current = createNoteSessionId();
    resetQuestionState("challenge");
    setAnswers([]);
    setQuestionNumber(1);
    setChallengeFinished(false);
  }

  function restartSpeed() {
    resetQuestionState("speed");
    setSpeedScore(0);
    setSpeedFailure(null);
    pausedTimeLeftRef.current = null;
    setSpeedPaused(false);
    setSpeedTimeLeftMs(secondsToMs(getSpeedTimeLimitSeconds(0)));
  }

  function resumeSpeed() {
    const remaining = pausedTimeLeftRef.current;
    if (remaining === null || document.visibilityState === "hidden") return;
    pausedTimeLeftRef.current = null;
    speedDeadlineAtRef.current = Date.now() + remaining;
    setSpeedPaused(false);
  }

  function resetQuestionState(questionMode: QuizMode) {
    setSelectedAnswerLabel(null);
    setQuestionReadingZone(activeReadingZone);
    answeredRef.current = false;
    recentHistoryRef.current = [];
    questionIndexRef.current = 1;
    setQuestion(generateQuestion(null, questionMode, recentHistoryRef.current, questionIndexRef.current));
  }

  function appendToRecentHistory(noteId: NoteId): NoteId[] {
    return [...recentHistoryRef.current, noteId].slice(-3);
  }

  return {
    question,
    questionReadingZone,
    selectedAnswerLabel,
    questionNumber,
    answers,
    challengeFinished,
    speedScore,
    speedFailure,
    speedFinished: speedFailure !== null,
    speedTimeLeftMs,
    speedPaused,
    resumeSpeed,
    selectAnswer,
    nextQuestion,
    restartChallenge,
    restartSpeed,
  };
}

function getExercisePool(mode: QuizMode, clef: Clef, progress: ProgressState, zone: ReadingZone) {
  const pool = getQuestionPool(mode, clef, progress, zone);
  // Empty review still needs a placeholder in the selected clef.
  return pool.length > 0 ? pool : getNotesForClefAndReadingZone(clef, zone);
}

function secondsToMs(seconds: number): number {
  return Math.round(seconds * 1000);
}
