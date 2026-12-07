import { useEffect, useRef, useState } from "react";
import { Award, ArrowLeft, BookOpen, Check, ChevronRight, MoreHorizontal, Swords, Star, Trophy, UserMinus, UserPlus, Users, X } from "lucide-react";
import { FriendAvatar } from "../components/PagePrimitives.jsx";

const profileColors = ["pink", "yellow", "peach", "orange"];
const setCardColors = ["peach", "pink", "yellow", "orange"];
const achievementTypes = [
  { key: "quizzes_attempted", label: "Quizzes attempted", icon: BookOpen },
  { key: "points_accumulated", label: "Points accumulated", icon: Star },
  { key: "challenges_won", label: "Challenges won", icon: Swords },
  { key: "friends", label: "Friends", icon: Users },
  { key: "flashcard_sets", label: "Flashcard sets", icon: Award },
];

export default function ProfilePage({ username, backLabel, user, friends, requests, leaderboard, sets, achievements, outgoingRequests, onBack, onOpenProfile, onOpenSet, onRequestFriend, onRemoveFriendRequest, onAcceptFriendRequest, onDeclineFriendRequest, onRemoveFriend, isAuthenticated, currentUsername, profileLoading, profileError, onRequestLogin }) {
  const [profileView, setProfileView] = useState("sets");
  const [friendMenuOpen, setFriendMenuOpen] = useState(false);
  const friendMenuRef = useRef(null);
  useEffect(() => setFriendMenuOpen(false), [username]);
  useEffect(() => {
    if (!friendMenuOpen) return undefined;

    function closeOnOutsideClick(event) {
      if (!friendMenuRef.current?.contains(event.target)) setFriendMenuOpen(false);
    }

    function closeOnEscape(event) {
      if (event.key === "Escape") setFriendMenuOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [friendMenuOpen]);
  const friend = friends.find((item) => item.username === username);
  const incomingRequest = requests.find((item) => item.username === username);
  const outgoingRequest = outgoingRequests.find((item) => item.username === username);
  const standing = leaderboard.findIndex((entry) => entry.username === username);
  const fallbackPoints = friend?.points ?? leaderboard.find((entry) => entry.username === username)?.points;
  const points = user?.points ?? fallbackPoints ?? (profileLoading ? "…" : profileError ? "—" : 0);
  const pointsLabel = points === "…" ? "loading" : points === "—" ? "unavailable" : "points";
  const color = friend?.color ?? leaderboard.find((entry) => entry.username === username)?.color ?? profileColors[username.length % profileColors.length];
  const createdSets = sets.filter((set) => set.owner?.toLowerCase() === username.toLowerCase());
  const isCurrentUser = Boolean(isAuthenticated && username.toLowerCase() === currentUsername?.toLowerCase());
  const relationship = isCurrentUser ? "self" : friend ? "friend" : incomingRequest ? "incoming" : outgoingRequest ? "outgoing" : "none";
  const achievementRows = achievementTypes.map((type) => ({
    ...type,
    achievements: achievements
      .filter((achievement) => achievement.category === type.key)
      .sort((first, second) => {
        const earnedAtDifference = new Date(second.earned_at || 0) - new Date(first.earned_at || 0);
        return earnedAtDifference || second.achievement_id - first.achievement_id;
      }),
  })).filter((type) => type.achievements.length);
  const featuredAchievements = achievementRows.map(({ label, icon: TypeIcon, achievements: rowAchievements }) => ({ ...rowAchievements[0], typeLabel: label, typeIcon: TypeIcon }));
  const remainingAchievements = achievementRows.flatMap(({ label, icon: TypeIcon, achievements: rowAchievements }) => rowAchievements.slice(1).map((achievement) => ({ ...achievement, typeLabel: label, typeIcon: TypeIcon })));

  return (
    <section className="profile-page">
      <button className="back-btn" onClick={onBack}><ArrowLeft size={16} /> Back to {isCurrentUser ? "your space" : backLabel}</button>
      <div className={`profile-hero ${color}`}>
        <div className="profile-avatar-wrap"><FriendAvatar username={username} color={color} /></div>
        <div className="profile-identity">
          <div className="eyebrow">{isCurrentUser ? "YOUR LEARNING PROFILE" : "QUIZLOT LEARNER"}</div>
          <h2>@{username}</h2>
          <p>{user?.email || friend?.email || (isCurrentUser ? "Keep learning, one question at a time." : "This learner is building their Quizlot journey.")}</p>
        </div>
        <div className="profile-spark">✦</div>
      </div>

      <div className={`profile-stats ${isCurrentUser ? "" : "profile-stats-four"}`}>
        <div><Trophy size={18} /><strong>{points}</strong><span>{pointsLabel}</span></div>
        <div><BookOpen size={18} /><strong>{createdSets.length}</strong><span>study sets</span></div>
        <div><Trophy size={18} /><strong>{standing >= 0 ? `#${standing + 1}` : "—"}</strong><span>leaderboard rank</span></div>
        {!isCurrentUser && isAuthenticated && <div className={`relationship-stat relationship-${relationship}`}>
          <Users size={18} />
          <strong>{relationship === "friend" ? "Friends" : relationship === "incoming" ? "Incoming" : relationship === "outgoing" ? "Pending" : "Not friends"}</strong>
          <span>connection</span>
          <div className="profile-friend-menu" ref={friendMenuRef}>
            <button
              className="profile-friend-menu-trigger"
              type="button"
              aria-label="Friend options"
              aria-haspopup="menu"
              aria-expanded={friendMenuOpen}
              onClick={() => setFriendMenuOpen((open) => !open)}
            >
              <MoreHorizontal size={20} />
            </button>
            {friendMenuOpen && <div className="profile-friend-menu-list" role="menu">
              {relationship === "friend" && <button type="button" role="menuitem" onClick={() => { onRemoveFriend(username); setFriendMenuOpen(false); }}><UserMinus size={15} /> Unadd friend</button>}
              {relationship === "outgoing" && <button type="button" role="menuitem" onClick={() => { onRemoveFriendRequest(username); setFriendMenuOpen(false); }}><X size={15} /> Cancel request</button>}
              {relationship === "incoming" && <>
                <button type="button" role="menuitem" onClick={() => { onAcceptFriendRequest(username); setFriendMenuOpen(false); }}><Check size={15} /> Accept request</button>
                <button type="button" role="menuitem" onClick={() => { onDeclineFriendRequest(username); setFriendMenuOpen(false); }}><X size={15} /> Deny request</button>
              </>}
              {relationship === "none" && <button type="button" role="menuitem" onClick={() => { onRequestFriend(username); setFriendMenuOpen(false); }}><UserPlus size={15} /> Request to be friends</button>}
            </div>}
          </div>
        </div>}
      </div>

      <div className="profile-sets">
        <div className="profile-view-tabs" role="tablist" aria-label="Profile content">
          <button className={profileView === "sets" ? "active" : ""} role="tab" aria-selected={profileView === "sets"} onClick={() => setProfileView("sets")}><BookOpen size={15} /> Created sets</button>
          <button className={profileView === "achievements" ? "active" : ""} role="tab" aria-selected={profileView === "achievements"} onClick={() => setProfileView("achievements")}><Award size={15} /> Achievements</button>
        </div>
        {profileView === "sets" && <div className="eyebrow">{createdSets.length ? "CREATED STUDY SETS" : `${username.toUpperCase()} DOES NOT HAVE ANY SETS YET`}</div>}
        {profileView === "sets" && createdSets.length ? (
          <div className="set-grid">
            {createdSets.map((set, index) => (
              <article className="set-card" key={set.set_id} onClick={() => onOpenSet(set)} onKeyDown={(event) => event.key === "Enter" && onOpenSet(set)} tabIndex="0">
                <div className={`set-art ${set.color || setCardColors[index % setCardColors.length]}`}>
                  <span className="art-label">{set.question_count || 0} QUESTIONS</span>
                  <div className="art-illustration">{index % 4 === 0 ? "⌘" : index % 4 === 1 ? "✿" : index % 4 === 2 ? "✦" : "∑"}</div>
                  <span className="art-spark">✧</span>
                </div>
                <div className="set-info">
                  <h3>{set.title}</h3>
                  <p>{set.description || "A study set ready for you to explore."}</p>
                  <div className="set-footer">
                    <button className="creator profile-creator" onClick={(event) => { event.stopPropagation(); onOpenProfile(set.owner || username); }}><span className="creator-avatar">{(set.owner || username).charAt(0).toUpperCase()}</span><span>by <b>{set.owner || username}</b></span></button>
                    <button className="start-btn" onClick={(event) => { event.stopPropagation(); onOpenSet(set); }}>View <ChevronRight size={16} /></button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : profileView === "achievements" ? (
          achievementRows.length ? <div className="achievement-sections">
            <section>
              <div className="achievement-section-heading">Top achievements</div>
              <div className="achievement-grid achievement-featured-grid">
                {featuredAchievements.map((achievement) => <AchievementCard key={achievement.achievement_id} achievement={achievement} featured />)}
              </div>
            </section>
            {remainingAchievements.length > 0 && <section>
              <div className="achievement-section-heading">More</div>
              <div className="achievement-grid">
                {remainingAchievements.map((achievement) => <AchievementCard key={achievement.achievement_id} achievement={achievement} />)}
              </div>
            </section>}
          </div> : <div className="achievement-empty"><Award size={22} /><span>No achievements earned yet.</span></div>
        ) : null}
      </div>

    </section>
  );
}

function AchievementCard({ achievement, featured = false }) {
  const TypeIcon = achievement.typeIcon || Award;

  return (
    <article className={`achievement-card ${featured ? "featured" : ""}`}>
      <div className="achievement-art"><TypeIcon size={22} /></div>
      <div className="achievement-info"><span className="achievement-type">{achievement.typeLabel}</span><h3>{achievement.name}</h3><p>{achievement.description}</p></div>
      <Check size={15} className="achievement-check" />
    </article>
  );
}
