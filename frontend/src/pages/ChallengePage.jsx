import { useEffect, useState } from "react";
import { ArrowLeft, Check, ChevronRight, Clock3, Swords, Trophy } from "lucide-react";

const pointsByDifficulty = { easy: 1, medium: 2, hard: 3 };

function scoreOutcomeClass(points, opponentPoints) {
  if (points === 0 && opponentPoints === 0) return "score-loss";
  if (points > opponentPoints) return "score-win";
  if (points < opponentPoints) return "score-loss";
  return "score-tie";
}

export default function ChallengePage({ challenge, session, onBack, onSubmit, onRefresh }) {
  const cards = session.cards || [];
  const [cardIndex, setCardIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [answers, setAnswers] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sessionState, setSessionState] = useState(session);
  const card = cards[cardIndex];
  const cardPoints = pointsByDifficulty[card?.difficulty || "medium"] || 2;
  const results = sessionState.results;
  const waiting = sessionState.awaiting_opponent;

  useEffect(() => {
    setSessionState(session);
  }, [session]);

  useEffect(() => {
    if (!waiting || results) return undefined;
    const timer = window.setInterval(async () => {
      try {
        const latest = await onRefresh();
        setSessionState(latest);
      } catch {
        // Keep the waiting state; a later refresh can recover from transient API errors.
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [waiting, results, onRefresh]);

  async function submitAnswer(event) {
    event.preventDefault();
    if (isSubmitting || !answer.trim()) return;
    const updatedAnswers = [...answers, { question_num: card.question_num, answer }];
    setAnswers(updatedAnswers);
    setAnswer("");
    if (cardIndex < cards.length - 1) {
      setCardIndex((current) => current + 1);
      return;
    }
    setIsSubmitting(true);
    try {
      const submission = await onSubmit(updatedAnswers);
      setSessionState((current) => ({ ...current, ...submission }));
    } catch (error) {
      setAnswers((current) => current.slice(0, -1));
      setAnswer(answer);
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!cards.length && !results) {
    return (
      <section className="quiz-page challenge-page">
        <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Back to challenges</button>
        <div className="empty-state study-empty"><h2>No questions available</h2><p>This challenge set does not contain any quiz cards.</p></div>
      </section>
    );
  }

  return (
    <section className="quiz-page challenge-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Back to challenges</button>
      <div className="quiz-heading">
        <div>
          <div className="eyebrow"><Swords size={14} /> CHALLENGE MATCH</div>
          <h2>{challenge.title}</h2>
          <p>Playing against @{challenge.opponent?.username || "your friend"}</p>
        </div>
      </div>

      {results ? (
        <div className="challenge-results">
          <div className="challenge-results-hero">
            <div className="challenge-results-trophy"><Trophy size={23} /></div>
            <div className="study-card-topline">MATCH COMPLETE</div>
            <h3>{results.your_score > results.opponent_score ? "You won the match!" : results.your_score < results.opponent_score ? `@${challenge.opponent?.username} won!` : "It’s a tie!"}</h3>
            <div className="challenge-score-comparison">
              <div><span>You</span><strong>{results.your_score}</strong><small>points</small></div>
              <b>—</b>
              <div><span>@{challenge.opponent?.username}</span><strong>{results.opponent_score}</strong><small>points</small></div>
            </div>
          </div>
          <div className="challenge-question-results">
            <h3>Question-by-question</h3>
            {results.questions.map((item) => (
              <article className={`challenge-question-result ${item.your_correct ? "question-correct" : "question-wrong"}`} key={item.question_num}>
                <div><span className="eyebrow">QUESTION {item.question_num}</span>
                  <strong>{item.question}</strong>
                  <span className="challenge-correct-answer">Correct answer: {item.correct_answer}</span>
                </div>
                <div className="challenge-answer-compare">
                  <span><b>You: </b><b className={`challenge-earned ${scoreOutcomeClass(item.points_earned, item.opponent_points)}`}>+<span className="challenge-earned-value">{item.points_earned}</span> pts</b></span>
                  <span><b>@{challenge.opponent?.username}: </b><b className={`challenge-earned ${scoreOutcomeClass(item.opponent_points, item.points_earned)}`}>+<span className="challenge-earned-value">{item.opponent_points}</span> pts</b></span>
                </div>
              </article>
            ))}
          </div>
          <button className="secondary-action quiz-back-after" onClick={onBack}>Back to challenges</button>
        </div>
      ) : waiting || sessionState.my_completed ? (
        <div className="quiz-complete challenge-waiting">
          <div className="study-card-topline"><Clock3 size={14} /> YOUR ANSWERS ARE IN</div>
          <h3>Waiting for @{challenge.opponent?.username} to finish.</h3>
          <p>Your score will be revealed when both players have completed the challenge. This page checks for results automatically.</p>
          <button className="primary-action" onClick={async () => setSessionState(await onRefresh())}>Check for results</button>
          <button className="secondary-action quiz-back-after" onClick={onBack}>Back to challenges</button>
        </div>
      ) : card ? (
        <>
          <div className="study-progress"><b>{cardIndex + 1}</b> / {cards.length}</div>
          <form className="quiz-card" onSubmit={submitAnswer}>
            <div className="study-card-topline">QUESTION {cardIndex + 1}</div>
            <h3>{card.question}</h3>
            <label className="quiz-answer-label" htmlFor="challenge-answer">Your answer</label>
            <textarea
              id="challenge-answer"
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
              autoFocus
            />
            <button className="primary-action quiz-submit" type="submit" disabled={!answer.trim() || isSubmitting}>
              <Check size={16} /> {isSubmitting ? "Submitting..." : cardIndex === cards.length - 1 ? "Finish challenge" : "Next question"} <ChevronRight size={16} />
            </button>
          </form>
          <div className="quiz-difficulty"><span className={`difficulty ${card.difficulty || "medium"}`}>{card.difficulty || "medium"}</span><span>Worth {cardPoints} base point{cardPoints === 1 ? "" : "s"}. Earn double if your opponent misses it.</span></div>
        </>
      ) : null}
    </section>
  );
}
