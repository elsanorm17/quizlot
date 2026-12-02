import { useMemo, useState } from "react";
import { Search, Swords, X } from "lucide-react";

export default function ChallengeInviteModal({ currentUser, friends, sets, initialFriend = null, onClose, onCreateChallenge, onChallengeCreated, onError }) {
  const [friendQuery, setFriendQuery] = useState("");
  const [selectedFriend, setSelectedFriend] = useState(initialFriend);
  const [isChoosingSet, setIsChoosingSet] = useState(Boolean(initialFriend));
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
      onError(error.message || "Could not send challenge invite.");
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
        {!isChoosingSet ? (
          <>
            <div className="search-box modal-search-box"><Search size={18} /><input autoFocus aria-label="Search friends to challenge" placeholder="Search your friends..." value={friendQuery} onChange={(event) => setFriendQuery(event.target.value)} /></div>
            <div className="user-search-results">
              {matchingFriends.map((friend, index) => (
                <button
                  className={`user-search-result challenge-choice ${selectedFriend?.username === friend.username ? "selected" : ""}`}
                  key={friend.username}
                  aria-pressed={selectedFriend?.username === friend.username}
                  onClick={() => setSelectedFriend(friend)}
                >
                  <span className={`friend-avatar ${friend.color || ["pink", "yellow", "peach", "orange"][index % 4]}`}>{friend.username.slice(0, 2).toUpperCase()}</span>
                  <span className="user-search-copy"><strong>@{friend.username}</strong><span>{friend.email} · {friend.points} pts</span></span>
                </button>
              ))}
              {!matchingFriends.length && <p className="search-message">No friends match that search.</p>}
            </div>
            <button className="challenge-primary invite-submit" disabled={!selectedFriend} onClick={() => setIsChoosingSet(true)}>
              Choose study set
            </button>
          </>
        ) : (
          <>
            <div className="search-box modal-search-box"><Search size={18} /><input autoFocus aria-label="Search study sets for challenge" placeholder="Search study sets..." value={setQuery} onChange={(event) => setSetQuery(event.target.value)} /></div>
            <div className="user-search-results">
              {matchingSets.map((studySet, index) => (
                <button
                  className={`user-search-result challenge-choice ${selectedSet?.set_id === studySet.set_id ? "selected" : ""}`}
                  key={studySet.set_id}
                  aria-pressed={selectedSet?.set_id === studySet.set_id}
                  onClick={() => setSelectedSet(studySet)}
                >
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
