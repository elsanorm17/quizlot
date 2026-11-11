import { ArrowLeft, ChevronLeft, ChevronRight, RotateCw } from "lucide-react";
import { useState } from "react";

export default function StudyPage({ set, onBack }) {
  const cards = set.cards || set.flashcards || [];
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [finished, setFinished] = useState(false);
  const card = cards[cardIndex];

  function moveCard(direction) {
    if (direction > 0 && cardIndex === cards.length - 1) {
      setFinished(true);
      setFlipped(false);
      return;
    }
    setCardIndex((current) => current + direction);
    setFlipped(false);
  }

  function restart() {
    setCardIndex(0);
    setFlipped(false);
    setFinished(false);
  }

  if (!card) {
    return (
      <section className="study-page">
        <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Back to set</button>
        <div className="empty-state study-empty">
          <h2>This set is ready for its first card</h2>
          <p>There are no questions to study yet.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="study-page">
      <button className="back-link" onClick={onBack}><ArrowLeft size={16} /> Back to set</button>
      <div className="study-heading">
        <div>
          <div className="eyebrow">STUDY MODE</div>
          <h2>{set.title}</h2>
          <p>One card at a time. Take a moment, then reveal what you know.</p>
        </div>
        <div className="study-progress"><b>{cardIndex + 1}</b> / {cards.length}</div>
      </div>
      {finished ? (
        <>
          <div className="study-complete">
            <div className="study-card-topline">SET COMPLETE</div>
            <h3>You reached the end of this set.</h3>
            <p>Ready to run through these cards again?</p>
            <button className="primary-action" onClick={restart}>Restart set</button>
          </div>
          <div className="study-controls study-complete-controls">
            <button className="secondary-action" onClick={() => setFinished(false)}><ChevronLeft size={16} /> Previous</button>
            <span />
            <span />
          </div>
        </>
      ) : (
        <>
          <button
            className={`study-card ${flipped ? "is-flipped" : ""}`}
            onClick={() => setFlipped((current) => !current)}
            aria-label={flipped ? "Show question" : "Reveal answer"}
            aria-pressed={flipped}
          >
            <span className="study-card-inner">
              <span className="study-card-face study-card-front">
                <span className="study-card-topline">QUESTION</span>
                <span className="study-card-text">{card.question}</span>
                <span className="study-card-hint">Click to reveal the answer</span>
              </span>
              <span className="study-card-face study-card-back">
                <span className="study-card-topline">ANSWER</span>
                <span className="study-card-text">{card.answer}</span>
                <span className="study-card-hint">Click to see the question</span>
              </span>
            </span>
          </button>
          <div className="study-controls">
            {cardIndex > 0 ? (
              <button className="secondary-action" onClick={() => moveCard(-1)}><ChevronLeft size={16} /> Previous</button>
            ) : <button className="secondary-action study-control-placeholder" tabIndex="-1" aria-hidden="true"><ChevronLeft size={16} /> Previous</button>}
            <span>{card.difficulty || "medium"}</span>
            <button className="primary-action" onClick={() => moveCard(1)}>Next <ChevronRight size={16} /></button>
          </div>
        </>
      )}
    </section>
  );
}