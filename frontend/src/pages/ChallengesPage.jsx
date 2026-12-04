import { useState } from "react";
import { Swords, UserPlus, Users } from "lucide-react";
import ChallengeInviteModal from "../components/ChallengeInviteModal.jsx";
import { FriendAvatar, Notice } from "../components/PagePrimitives.jsx";

const filters = ["All challenges", "Incoming", "Active", "Completed"];

function ChallengeCard({ challenge, studySet, onOpenProfile, onAction, onAccept, onDecline, onStart, onViewResults, setColor }) {
  const isIncoming = challenge.status === "incoming";
  const isCompleted = challenge.status === "completed";
  const opponent = isIncoming ? (challenge.from || challenge.opponent) : challenge.opponent;

  return (
    <article
      className={`challenge-card ${isCompleted ? "challenge-completed" : ""}`}
    >
      <div className={`challenge-card-top challenge-header-${setColor}`}>
        <div className="challenge-lead">
          <div className="challenge-icon">
            <Swords size={19} />
          </div>
          <button
            className="challenge-opponent-name"
            onClick={() => onOpenProfile(opponent.username)}
            aria-label={`Open @${opponent.username}'s profile`}
          >
            @{opponent.username}
          </button>
        </div>
      </div>

      <div className="challenge-title-row">
        <div>
          <div className="eyebrow">CHALLENGE ON</div>
          <h3>{studySet?.title || challenge.title}</h3>
        </div>
      </div>
      <p className="challenge-description">{studySet?.description || ""}</p>

      <div className="challenge-footer">
        {isIncoming ? (
          <>
            <button className="challenge-secondary" onClick={() => onDecline(challenge)}>
              Decline
            </button>
            <button className="challenge-primary" onClick={() => onAccept(challenge)}>
              Accept
            </button>
          </>
        ) : isCompleted ? (
          <button className="challenge-primary" onClick={() => onViewResults(challenge)}>
            View results
          </button>
        ) : (
          <button className="challenge-primary" disabled={!challenge.accepted || challenge.my_completed} onClick={() => onStart(challenge)}>
            {challenge.my_completed ? "Answers submitted" : challenge.accepted ? "Continue challenge" : "Waiting for ooponent"}
          </button>
        )}
      </div>
    </article>
  );
}

export default function ChallengesPage({ currentUser, friends, sets, challenges, notice, setNotice, onOpenProfile, onCreateChallenge, onChallengeCreated, onAccept, onDecline, onStart, onViewResults }) {
  const [filter, setFilter] = useState("All challenges");
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const visibleChallenges = filterChallenges(challenges, filter);

  return (
    <section className="sets-section challenges-section">
      <div className="section-heading">
        <div>
          <div className="eyebrow">
            <Swords size={14} /> FRIENDLY COMPETITION
          </div>
          <h2>Challenges</h2>
          <p>Put your knowledge to the test with people you know.</p>
        </div>
        <button className="create-btn" onClick={() => setIsInviteOpen(true)}>
          <UserPlus size={17} />
          Challenge a friend
        </button>
      </div>

      <Notice message={notice} onDismiss={() => setNotice("")} />

      {isInviteOpen && (
        <ChallengeInviteModal
          currentUser={currentUser}
          friends={friends}
          sets={sets}
          onClose={() => setIsInviteOpen(false)}
          onCreateChallenge={onCreateChallenge}
          onChallengeCreated={(challenge) => {
            onChallengeCreated(challenge);
            setIsInviteOpen(false);
            setNotice("Challenge invite sent.");
          }}
          onError={setNotice}
        />
      )}

      <div className="challenge-tabs" role="tablist" aria-label="Challenge views">
        {filters.map((item) => {
          const count = item === "All challenges"
            ? challenges.length
            : visibleCount(challenges, item);

          return (
            <button
              key={item}
              className={filter === item ? "selected" : ""}
              onClick={() => setFilter(item)}
              role="tab"
              aria-selected={filter === item}
            >
              {item}
              <span>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="challenge-grid">
        {visibleChallenges.map((challenge) => {
          const studySet = sets.find((item) => item.set_id === challenge.set_id);
          return (
            <ChallengeCard
              key={challenge.id}
              challenge={challenge}
              studySet={studySet}
              onOpenProfile={onOpenProfile}
              onAction={setNotice}
              onAccept={onAccept}
              onDecline={onDecline}
              onStart={onStart}
              onViewResults={onViewResults}
              setColor={studySet?.color || ["peach", "pink", "yellow", "orange"][(challenge.id + 1) % 4]}
            />
          );
        })}
      </div>

      {visibleChallenges.length === 0 && (
        <div className="empty-state">
          <Users size={24} />
          <h3>No challenges here yet</h3>
          <p>Invite a friend and make your next study session a match.</p>
        </div>
      )}
    </section>
  );
}

function filterChallenges(challenges, filter) {
  if (filter === "All challenges") return challenges;

  const status = filter.toLowerCase();
  return challenges.filter((challenge) => challenge.status === status);
}

function visibleCount(challenges, filter) {
  return filterChallenges(challenges, filter).length;
}
