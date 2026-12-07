import { ArrowLeft, Check, ChevronRight, RotateCw, X } from "lucide-react";
import { useRef, useState } from "react";

const pointsByDifficulty = { easy: 1, medium: 2, hard: 3 };

function normalizeAnswer(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function answerDistance(first, second) {
  const previous = Array.from({ length: second.length + 1 }, (_, index) => index);
  for (let firstIndex = 1; firstIndex <= first.length; firstIndex += 1) {
    const current = [firstIndex];
    for (let secondIndex = 1; secondIndex <= second.length; secondIndex += 1) {
      current[secondIndex] = Math.min(
        current[secondIndex - 1] + 1,
        previous[secondIndex] + 1,
        previous[secondIndex - 1] + (first[firstIndex - 1] === second[secondIndex - 1] ? 0 : 1),
      );
    }
    previous.splice(0, previous.length, ...current);
  }
  return previous[second.length];
}

function gradeAnswer(answer, expected) {
  const normalizedAnswer = normalizeAnswer(answer);
  const normalizedExpected = normalizeAnswer(expected);
  if (!normalizedAnswer) return "wrong";
  if (normalizedAnswer === normalizedExpected) return "correct";
  if (normalizedAnswer.includes(normalizedExpected) || normalizedExpected.includes(normalizedAnswer)) return "close";
  const allowedDistance = Math.max(2, Math.floor(normalizedExpected.length * 0.2));
  return answerDistance(normalizedAnswer, normalizedExpected) <= allowedDistance ? "close" : "wrong";
}

export default function QuizPage({ set, onBack, onQuizComplete, authenticated }) {
  const cards = set.cards || set.flashcards || [];
  const [cardIndex, setCardIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [answers, setAnswers] = useState([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const completionStarted = useRef(false);
  const card = cards[cardIndex];
  const cardPoints = pointsByDifficulty[card?.difficulty || "medium"] || 2;

  function submitAnswer(event) {
    event.preventDefault();
    if (result) return;
    const grade = gradeAnswer(answer, card.answer);
    setResult(grade);
    setAnswers((current) => [
      ...current.filter((item) => item.question_num !== (card.question_num ?? cardIndex + 1)),
      { question_num: card.question_num ?? cardIndex + 1, answer, accepted_close: false },
    ]);
    if (grade === "correct") {
      setScore((current) => current + cardPoints);
    }
  }

  function acceptAnswer() {
    if (result !== "close") return;
    setResult("correct");
    setScore((current) => current + cardPoints);
    setAnswers((current) => current.map((item) => item.question_num === (card.question_num ?? cardIndex + 1)
      ? { ...item, accepted_close: true }
      : item));
  }

  function moveNext() {
    if (cardIndex === cards.length - 1) {
      if (completionStarted.current) return;
      completionStarted.current = true;
      setFinished(true);
      if (onQuizComplete) {
        setSaving(true);
        onQuizComplete(set.set_id, answers)
          .catch((error) => setSaveError(error.message || "Could not save quiz results."))
          .finally(() => setSaving(false));
      }
      return;
    }
    setCardIndex((current) => current + 1);
    setAnswer("");
    setResult(null);
  }

  function restart() {
    completionStarted.current = false;
    setCardIndex(0);
    setAnswer("");
    setResult(null);
    setScore(0);
    setFinished(false);
    setAnswers([]);
    setSaving(false);
    setSaveError("");
  }

  if (!card) {
    return (
      <section className="quiz-page">
        <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Back to set</button>
        <div className="empty-state study-empty">
          <h2>This set is ready for its first question</h2>
          <p>There are no flashcards to quiz yourself on yet.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="quiz-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Back to set</button>
      <div className="quiz-heading">
        <div>
          <div className="eyebrow">QUIZ MODE</div>
          <h2>{set.title}</h2>
          <p>Put your knowledge to the test.</p>
        </div>
        <div className="quiz-score"><span>✦</span> {score} pts this round</div>
      </div>
      <div className="study-progress"><b>{finished ? cards.length : cardIndex + 1}</b> / {cards.length}</div>
      {finished ? (
        <div className="quiz-complete">
          <div className="study-card-topline">QUIZ COMPLETE</div>
          <h3>You earned {score} point{score === 1 ? "" : "s"}.</h3>
          <p>{authenticated ? "Nice work. Run it back whenever you want another pass." : "Nice work. Log in to save your score and earn points."}</p>
          {saving && <p role="status">Saving your score…</p>}
          {!saving && !saveError && authenticated && <p role="status">Your score has been added to your total.</p>}
          {saveError && <p className="quiz-feedback wrong" role="alert">{saveError} Your displayed total may not include this quiz.</p>}
          <button className="primary-action" onClick={restart} disabled={saving}><RotateCw size={16} /> Retry quiz</button>
        </div>
      ) : (
        <form className="quiz-card" onSubmit={submitAnswer}>
          <div className="study-card-topline">QUESTION</div>
          <h3>{card.question}</h3>
          <label className="quiz-answer-label" htmlFor="quiz-answer">Your answer</label>
          <textarea
            id="quiz-answer"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Type what you think..."
            rows="3"
            disabled={Boolean(result)}
            autoFocus
          />
          {!result && <button className="primary-action quiz-submit" type="submit"><Check size={16} /> Check answer</button>}
          {result === "correct" && (
            <div className="quiz-feedback correct" role="status">
              <strong>That’s right. +{cardPoints} points</strong>
              <span>{card.answer}</span>
            </div>
          )}
          {result === "close" && (
            <div className="quiz-feedback close" role="status">
              <strong>That looks close.</strong>
              <span>Expected answer: {card.answer}</span>
              <div className="quiz-feedback-actions">
                <button className="primary-action" type="button" onClick={acceptAnswer}><Check size={16} /> My answer was right</button>
                <button className="secondary-action" type="button" onClick={() => setResult("wrong")}><X size={16} /> I was wrong</button>
              </div>
            </div>
          )}
          {result === "wrong" && (
            <div className="quiz-feedback wrong" role="status">
              <strong>No points this time.</strong>
              <span>The answer was: {card.answer}</span>
            </div>
          )}
          {result && result !== "close" && (
            <button className="primary-action quiz-next" type="button" onClick={moveNext}>Next question <ChevronRight size={16} /></button>
          )}
        </form>
      )}
      {!finished && !result && <div className="quiz-difficulty"><span className={`difficulty ${card.difficulty || "medium"}`}>{card.difficulty || "medium"}</span><span>Worth {cardPoints} point{cardPoints === 1 ? "" : "s"}</span></div>}
      {finished && <button className="secondary-action quiz-back-after" onClick={onBack}>Back to set</button>}
    </section>
  );
}
