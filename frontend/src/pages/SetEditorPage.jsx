import { ArrowLeft, Check, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

const emptyCard = () => ({ question: "", answer: "", difficulty: "medium" });
const subjects = ["Computer Science", "Biology", "Geography", "Math"];
const coverColors = ["peach", "pink", "yellow", "orange"];
const difficulties = ["easy", "medium", "hard"];

export default function SetEditorPage({ set, onCancel, onSave }) {
  const [draft, setDraft] = useState(() => ({
    ...set,
    cards: (set.cards || set.flashcards || []).map((card) => ({ ...card })),
  }));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const isEditing = Boolean(set.set_id);

  function updateField(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function updateCard(index, field, value) {
    setDraft((current) => ({
      ...current,
      cards: current.cards.map((card, cardIndex) => (
        cardIndex === index ? { ...card, [field]: value } : card
      )),
    }));
  }

  function removeCard(index) {
    setDraft((current) => ({
      ...current,
      cards: current.cards.filter((_, cardIndex) => cardIndex !== index),
    }));
  }

  async function save(event) {
    event.preventDefault();
    if (isSaving) return;
    const cards = draft.cards.filter((card) => card.question.trim() || card.answer.trim());
    if (!draft.title.trim()) {
      setError("Give your study set a title before saving.");
      return;
    }
    if (!cards.length || cards.some((card) => !card.question.trim() || !card.answer.trim())) {
      setError("Add a question and answer to each flashcard, or remove empty rows.");
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      await onSave({
        ...draft,
        title: draft.title.trim(),
        description: (draft.description || "").trim(),
        cards: cards.map((card, index) => ({
          ...card,
          question_num: index + 1,
        })),
      });
    } catch (saveError) {
      setError(saveError.message || "Could not save study set.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="set-editor-section">
      <button className="back-link" type="button" onClick={onCancel}>
        <ArrowLeft size={16} />
        Back to study sets
      </button>
      <div className="editor-heading">
        <div>
          <div className="eyebrow">{isEditing ? "EDIT YOUR SET" : "MAKE SOMETHING TO LEARN"}</div>
          <h2>{isEditing ? "Edit study set" : "Create a study set"}</h2>
          <p>Give your set a clear home, then add the questions you want to remember.</p>
        </div>
        <button className="secondary-action editor-cancel" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
      <form className="set-editor-form" onSubmit={save}>
        <div className="editor-details-panel">
          <div className="form-field form-field-wide">
            <label htmlFor="set-title">Set title</label>
            <input
              id="set-title"
              value={draft.title}
              onChange={(event) => updateField("title", event.target.value)}
              placeholder="Enter a title for your study set"
              autoFocus
            />
          </div>
          <div className="form-field form-field-wide">
            <label htmlFor="set-description">Description <span>Optional</span></label>
            <textarea
              id="set-description"
              rows="3"
              value={draft.description || ""}
              onChange={(event) => updateField("description", event.target.value)}
              placeholder="What will this set help someone practice?"
            />
          </div>
          <div className="form-field">
            <label htmlFor="set-tag">Subject</label>
            <select
              id="set-tag"
              value={draft.tag || "Computer Science"}
              onChange={(event) => updateField("tag", event.target.value)}
            >
              {subjects.map((subject) => <option key={subject}>{subject}</option>)}
            </select>
          </div>
          <div className="form-field">
            <label>Cover color</label>
            <div className="color-options">
              {coverColors.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`color-swatch ${color} ${draft.color === color ? "selected" : ""}`}
                  onClick={() => updateField("color", color)}
                  aria-label={`Use ${color} cover`}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="editor-cards-heading">
          <div>
            <div className="eyebrow">BUILD THE DECK</div>
            <h3>Flashcards</h3>
          </div>
          <span>{draft.cards.length} {draft.cards.length === 1 ? "card" : "cards"}</span>
        </div>
        <div className="editor-card-list">
          {draft.cards.map((card, index) => (
            <div className="editor-card" key={index}>
              <div className="editor-card-number">{String(index + 1).padStart(2, "0")}</div>
              <div className="form-field">
                <label htmlFor={`question-${index}`}>Question</label>
                <textarea
                  id={`question-${index}`}
                  rows="2"
                  value={card.question}
                  onChange={(event) => updateCard(index, "question", event.target.value)}
                  placeholder="Write a question..."
                />
              </div>
              <div className="form-field">
                <label htmlFor={`answer-${index}`}>Answer</label>
                <textarea
                  id={`answer-${index}`}
                  rows="2"
                  value={card.answer}
                  onChange={(event) => updateCard(index, "answer", event.target.value)}
                  placeholder="Write the answer..."
                />
              </div>
              <div className="editor-card-bottom">
                <label htmlFor={`difficulty-${index}`}>Difficulty</label>
                <select
                  id={`difficulty-${index}`}
                  value={card.difficulty || "medium"}
                  onChange={(event) => updateCard(index, "difficulty", event.target.value)}
                >
                  {difficulties.map((difficulty) => (
                    <option key={difficulty} value={difficulty}>
                      {difficulty.charAt(0).toUpperCase() + difficulty.slice(1)}
                    </option>
                  ))}
                </select>
                <button
                  className="icon-action"
                  type="button"
                  onClick={() => removeCard(index)}
                  disabled={draft.cards.length === 1}
                  aria-label={`Remove card ${index + 1}`}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
        <button
          className="add-card-btn"
          type="button"
          onClick={() => setDraft((current) => ({
            ...current,
            cards: [...current.cards, emptyCard()],
          }))}
        >
          <Plus size={16} />
          Add flashcard
        </button>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="editor-actions">
          <button className="secondary-action" type="button" onClick={onCancel}>
            Cancel
          </button>
          <button className="primary-action" type="submit" disabled={isSaving}>
            <Check size={16} />
            {isSaving ? "Saving…" : "Save set"}
          </button>
        </div>
      </form>
    </section>
  );
}