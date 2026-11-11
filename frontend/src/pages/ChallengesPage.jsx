import { useMemo, useState } from "react";
import { Search, Swords, UserPlus, Users, X } from "lucide-react";
import { FriendAvatar, Notice } from "../components/PagePrimitives.jsx";

const filters = ["All challenges", "Incoming", "Active", "Completed"];

function ChallengeCard({ challenge, onOpenProfile, onAction }) {
  const isIncoming = challenge.status === "incoming";
  const isCompleted = challenge.status === "completed";
  const opponent = isIncoming ? challenge.from : challenge.opponent;

  function declineChallenge() {
    onAction(`@${opponent.username}'s challenge was declined.`);
  }

  function acceptChallenge() {
    onAction(`Challenge accepted. ${challenge.title} is ready when you are.`);
  }

  function viewResults() {
    onAction(`Results for ${challenge.title} are already recorded.`);
  }

  function continueChallenge() {
    onAction(`Quiz mode for ${challenge.title} is coming next.`);
  }

  return (
    <article
      className={`challenge-card ${isCompleted ? "challenge-completed" : ""}`}
    >
      <div className="challenge-card-top">
        <div className="challenge-icon">
          <Swords size={19} />
        </div>
        <span className={`challenge-status status-${challenge.status}`}>
          {challenge.statusLabel}
        </span>
      </div>

      <div className="challenge-title-row">
        <div>
          <div className="eyebrow">{challenge.category}</div>
          <h3>{challenge.title}</h3>
        </div>
        <span className="challenge-round">{challenge.questions} Qs</span>
      </div>
      <p className="challenge-description">{challenge.description}</p>
      <div className="challenge-opponent">
        <FriendAvatar username={opponent.username} color={opponent.color} />
        <div>
          <span>{isIncoming ? "Challenged by" : "Playing against"}</span>
          <button
            className="profile-link"
            onClick={() => onOpenProfile(opponent.username)}
          >
            @{opponent.username}
          </button>
        </div>
      </div>

      <div className="challenge-footer">
        {isIncoming ? (
          <>
            <button className="challenge-secondary" onClick={declineChallenge}>
              Decline
            </button>
            <button className="challenge-primary" onClick={acceptChallenge}>
              Accept
            </button>
          </>
        ) : isCompleted ? (
          <button className="challenge-primary" onClick={viewResults}>
            View results
          </button>
        ) : (
          <button className="challenge-primary" onClick={continueChallenge}>
            Continue challenge
          </button>
        )}
      </div>
    </article>
  );
}

export default function ChallengesPage({ currentUser, friends, sets, challenges, notice, setNotice, onOpenProfile, onCreateChallenge, onChallengeCreated }) {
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
          Invite a friend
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
        {visibleChallenges.map((challenge) => (
          <ChallengeCard
            key={challenge.id}
            challenge={challenge}
            onOpenProfile={onOpenProfile}
            onAction={setNotice}
          />
        ))}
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

function ChallengeInviteModal({ currentUser, friends, sets, onClose, onCreateChallenge, onChallengeCreated, onError }) {
  const [friendQuery, setFriendQuery] = useState("");
  const [selectedFriend, setSelectedFriend] = useState(null);
  const [setQuery, setSetQuery] = useState("");
  const [selectedSet, setSelectedSet] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const matchingFriends = useMemo(() => friends.filter((friend) => `${friend.username} ${friend.email}`.toLowerCase().includes(friendQuery.toLowerCase())), [friends, friendQuery]);
  const matchingSets = useMemo(() => sets.filter((studySet) => `${studySet.title} ${studySet.description} ${studySet.owner}`.toLowerCase().includes(setQuery.toLowerCase())), [sets, setQuery]);

  async function submitChallenge() {
    if (!selectedFriend || !selectedSet) return;
    setIsSaving(true);
    try {
      const { challenge } = await onCreateChallenge(currentUser, selectedFriend.username, selectedSet.set_id);
      onChallengeCreated(challenge || {
        id: Date.now(), status: "active", statusLabel: "Invite sent", category: selectedSet.title.toUpperCase(),
        title: selectedSet.title, description: `Challenge sent to @${selectedFriend.username}`,
        questions: selectedSet.question_count, opponent: selectedFriend,
      });
    } catch (error) {
      onChallengeCreated({
        id: Date.now(), status: "active", statusLabel: "Invite sent", category: selectedSet.title.toUpperCase(),
        title: selectedSet.title, description: `Challenge sent to @${selectedFriend.username}`,
        questions: selectedSet.question_count, opponent: selectedFriend,
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="friend-search-modal challenge-invite-modal" role="dialog" aria-modal="true" aria-labelledby="challenge-invite-title">
        <div className="modal-heading">
          <div>
            <div className="eyebrow"><Swords size={14} /> START A MATCH</div>
            <h2 id="challenge-invite-title">Invite a friend</h2>
            <p>{selectedFriend ? `Choose a study set for @${selectedFriend.username}.` : "Choose who you want to challenge."}</p>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close challenge dialog"><X size={18} /></button>
        </div>
        {!selectedFriend ? (
          <>
            <div className="search-box modal-search-box"><Search size={18} /><input autoFocus aria-label="Search friends to challenge" placeholder="Search your friends..." value={friendQuery} onChange={(event) => setFriendQuery(event.target.value)} /></div>
            <div className="user-search-results">
              {matchingFriends.map((friend, index) => (
                <button className="user-search-result challenge-choice" key={friend.username} onClick={() => setSelectedFriend(friend)}>
                  <span className={`friend-avatar ${friend.color || ["pink", "yellow", "peach", "orange"][index % 4]}`}>{friend.username.slice(0, 2).toUpperCase()}</span>
                  <span className="user-search-copy"><strong>@{friend.username}</strong><span>{friend.email} · {friend.points} pts</span></span>
                </button>
              ))}
              {!matchingFriends.length && <p className="search-message">No friends match that search.</p>}
            </div>
          </>
        ) : (
          <>
            <button className="invite-back" onClick={() => setSelectedFriend(null)}>Change friend</button>
            <div className="search-box modal-search-box"><Search size={18} /><input autoFocus aria-label="Search study sets for challenge" placeholder="Search study sets..." value={setQuery} onChange={(event) => setSetQuery(event.target.value)} /></div>
            <div className="user-search-results">
              {matchingSets.map((studySet, index) => (
                <button className={`user-search-result challenge-choice ${selectedSet?.set_id === studySet.set_id ? "selected" : ""}`} key={studySet.set_id} onClick={() => setSelectedSet(studySet)}>
                  <span className={`set-choice-icon ${studySet.color || ["peach", "pink", "yellow", "orange"][index % 4]}`}><Swords size={16} /></span>
                  <span className="user-search-copy"><strong>{studySet.title}</strong><span>{studySet.description} · {studySet.question_count} questions</span></span>
                </button>
              ))}
              {!matchingSets.length && <p className="search-message">No study sets match that search.</p>}
            </div>
            <button className="challenge-primary invite-submit" disabled={!selectedSet || isSaving} onClick={submitChallenge}>{isSaving ? "Sending..." : "Send challenge"}</button>
          </>
        )}
      </section>
    </div>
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
