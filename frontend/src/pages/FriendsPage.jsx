import { useEffect, useState } from "react";
import { Search, UserPlus, Users, X } from "lucide-react";
import { searchUsers } from "../api.js";
import ChallengeInviteModal from "../components/ChallengeInviteModal.jsx";
import { FriendCard, FriendRequest, Notice } from "../components/PagePrimitives.jsx";

const demoSearchUsers = [
  { username: "joe_cool", email: "joe@example.com", points: 420 },
  { username: "charlieBrown", email: "charlie@example.com", points: 285 },
  { username: "woodstock", email: "woodstock@example.com", points: 190 },
  { username: "quizlot", email: "quizlot@example.com", points: 120 },
  { username: "shaq", email: "shaq@example.com", points: 95 },
  { username: "aaron", email: "aaron@example.com", points: 70 },
];

export default function FriendsPage({
  currentUser,
  friends,
  requests,
  search,
  setSearch,
  friendFilter,
  setFriendFilter,
  notice,
  setNotice,
  onOpenProfile,
  onRequestFriend,
  outgoingRequests,
  onAcceptFriendRequest,
  sets,
  onCreateChallenge,
  onChallengeCreated,
}) {
  const [isAddFriendsOpen, setIsAddFriendsOpen] = useState(false);
  const [challengeFriend, setChallengeFriend] = useState(null);
  const visibleFriends = friends.filter((friend) =>
    `${friend.username} ${friend.email}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <section className="sets-section friends-section">
      <div className="section-heading">
        <div>
          <div className="eyebrow"><Users size={14} /> YOUR CIRCLE</div>
          <h2>Friends</h2>
          <p>Connect with your friends and challenge them on quizzes.</p>
        </div>
        <button
          className="create-btn"
          onClick={() => setIsAddFriendsOpen(true)}
        >
          <UserPlus size={17} /> Add friends
        </button>
      </div>

      <Notice message={notice} onDismiss={() => setNotice("")} />

      {challengeFriend && (
        <ChallengeInviteModal
          currentUser={currentUser}
          friends={[challengeFriend]}
          sets={sets}
          initialFriend={challengeFriend}
          onClose={() => setChallengeFriend(null)}
          onCreateChallenge={onCreateChallenge}
          onChallengeCreated={(challenge) => {
            onChallengeCreated(challenge);
            setChallengeFriend(null);
            setNotice(`Challenge sent to @${challengeFriend.username}.`);
          }}
          onError={setNotice}
        />
      )}

      {isAddFriendsOpen && (
        <FriendSearchModal
          currentUser={currentUser}
          friends={friends}
          requests={requests}
          outgoingRequests={outgoingRequests}
          onClose={() => setIsAddFriendsOpen(false)}
          onOpenProfile={onOpenProfile}
          onRequestFriend={onRequestFriend}
          onAcceptFriendRequest={onAcceptFriendRequest}
          onNotice={setNotice}
        />
      )}

      <div className="search-row">
        <div className="search-box">
          <Search size={18} />
          <input
            aria-label="Search friends"
            placeholder="Search friends..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {search && (
            <button className="search-clear" onClick={() => setSearch("")} aria-label="Clear friend search">
              ×
            </button>
          )}
        </div>
      </div>

      <div className="friend-tabs" role="tablist" aria-label="Friend views">
        {["All friends", "Requests"].map((filter) => (
          <button
            key={filter}
            className={friendFilter === filter ? "selected" : ""}
            onClick={() => setFriendFilter(filter)}
            role="tab"
            aria-selected={friendFilter === filter}
          >
            {filter}
            <span>{filter === "Requests" ? requests.length : friends.length}</span>
          </button>
        ))}
      </div>

      {friendFilter === "Requests" ? (
        <div className="request-list">
          {requests.map((request) => (
            <FriendRequest
              key={request.username}
              request={request}
              onAccept={(username) => setNotice(`@${username} is now in your friends list.`)}
              onDecline={(username) => setNotice(`Request from @${username} dismissed.`)}
              onOpenProfile={onOpenProfile}
            />
          ))}
        </div>
      ) : (
        <div className="friend-grid">
          {visibleFriends.map((friend) => (
            <FriendCard
              key={friend.username}
              friend={friend}
              onOpenProfile={onOpenProfile}
              onChallenge={setChallengeFriend}
            />
          ))}
        </div>
      )}

      {friendFilter === "All friends" && visibleFriends.length === 0 && (
        <div className="empty-state">
          <Users size={24} />
          <h3>No friends found</h3>
          <p>Try a different name or username.</p>
        </div>
      )}
    </section>
  );
}

function FriendSearchModal({
  currentUser,
  friends,
  requests,
  outgoingRequests,
  onClose,
  onOpenProfile,
  onRequestFriend,
  onAcceptFriendRequest,
  onNotice,
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  function getLocalSearchResults(searchQuery) {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return demoSearchUsers.filter((user) => (
      user.username.toLowerCase() !== currentUser.toLowerCase()
      && `${user.username} ${user.email}`.toLowerCase().includes(normalizedQuery)
    ));
  }

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return undefined;
    }
    let active = true;
    setIsSearching(true);
    searchUsers(currentUser, query)
      .then(({ users }) => active && setResults(users))
      .catch(() => active && setResults(getLocalSearchResults(query)))
      .finally(() => active && setIsSearching(false));
    return () => { active = false; };
  }, [currentUser, query]);

  function getStatus(user) {
    if (friends.some((friend) => friend.username.toLowerCase() === user.username.toLowerCase())) return "friends";
    if (requests.some((request) => request.username.toLowerCase() === user.username.toLowerCase())) return "incoming";
    if (outgoingRequests.some((request) => request.username.toLowerCase() === user.username.toLowerCase())) return "requested";
    return user.status || "none";
  }

  function handleRequest(user) {
    onRequestFriend(user.username);
    onNotice(`Friend request sent to @${user.username}.`);
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="friend-search-modal" role="dialog" aria-modal="true" aria-labelledby="friend-search-title">
        <div className="modal-heading">
          <div>
            <div className="eyebrow"><UserPlus size={14} /> FIND YOUR PEOPLE</div>
            <h2 id="friend-search-title">Add friends</h2>
            <p>Search by username or email.</p>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close add friends dialog"><X size={18} /></button>
        </div>
        <div className="search-box modal-search-box">
          <Search size={18} />
          <input
            autoFocus
            aria-label="Search for users"
            placeholder="Search usernames or email..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && <button className="search-clear" onClick={() => setQuery("")} aria-label="Clear user search">×</button>}
        </div>
        <div className="user-search-results" aria-live="polite">
          {isSearching && <p className="search-message">Searching...</p>}
          {!isSearching && query.trim() && results.length === 0 && <p className="search-message">No users found. Try another username or email.</p>}
          {!query.trim() && <p className="search-message">Start typing to search the quizlot community.</p>}
          {results.map((user, index) => {
            const status = getStatus(user);
            return (
              <article className="user-search-result" key={user.username}>
                <button className="user-search-identity" onClick={() => { onClose(); onOpenProfile(user.username); }}>
                  <span className={`friend-avatar ${["pink", "yellow", "peach", "orange"][index % 4]}`}>{user.username.slice(0, 2).toUpperCase()}</span>
                  <span className="user-search-copy"><strong>@{user.username}</strong><span>{user.email} · {user.points} pts</span></span>
                </button>
                {status === "friends" && <span className="relationship-label">Friends</span>}
                {status === "requested" && <span className="relationship-label">Request sent</span>}
                {status === "incoming" && <button className="search-action accept-btn-wide" onClick={() => onAcceptFriendRequest(user.username)}>Accept</button>}
                {status === "none" && <button className="search-action" onClick={() => handleRequest(user)}>Add friend</button>}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
