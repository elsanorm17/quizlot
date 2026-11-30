const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export async function getUser(username) {
  const response = await fetch(`${API_BASE}/api/users/${encodeURIComponent(username)}`);
  if (!response.ok) throw new Error("Could not load user");
  return response.json();
}

export async function getStudySets() {
  const response = await fetch(`${API_BASE}/api/sets`);
  if (!response.ok) throw new Error("Could not load study sets");
  return response.json();
}

export async function getStudySet(setId) {
  const response = await fetch(`${API_BASE}/api/sets/${setId}`);
  if (!response.ok) throw new Error("Could not load study set");
  return response.json();
}

export async function recordSetExploration(setId, username) {
  const response = await fetch(`${API_BASE}/api/sets/${setId}/explore`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  if (!response.ok) throw new Error("Could not record study set");
  return response.json();
}

export async function submitQuizAttempt(username, setId, answers) {
  const response = await fetch(`${API_BASE}/api/quiz-attempts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, set_id: setId, answers }),
  });
  if (!response.ok) throw new Error("Could not save quiz results");
  return response.json();
}

export async function getFriends(username) {
  const response = await fetch(`${API_BASE}/api/friends?username=${encodeURIComponent(username)}`);
  if (!response.ok) throw new Error("Could not load friends");
  return response.json();
}

export async function searchUsers(username, query) {
  const params = new URLSearchParams({ username, query });
  const response = await fetch(`${API_BASE}/api/users/search?${params}`);
  if (!response.ok) throw new Error("Could not search users");
  return response.json();
}

export async function sendFriendRequest(sender, receiver) {
  const response = await fetch(`${API_BASE}/api/friend-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sender, receiver }),
  });
  if (!response.ok) throw new Error("Could not send friend request");
  return response.json();
}

export async function getLeaderboard(username) {
  const response = await fetch(`${API_BASE}/api/leaderboard?username=${encodeURIComponent(username)}`);
  if (!response.ok) throw new Error("Could not load leaderboard");
  return response.json();
}

export async function getAchievements(username) {
  const response = await fetch(`${API_BASE}/api/achievements?username=${encodeURIComponent(username)}`);
  if (!response.ok) throw new Error("Could not load achievements");
  return response.json();
}

export async function getChallenges(username) {
  const response = await fetch(`${API_BASE}/api/challenges?username=${encodeURIComponent(username)}`);
  if (!response.ok) throw new Error("Could not load challenges");
  return response.json();
}

export async function createChallenge(creator, opponent, setId) {
  const response = await fetch(`${API_BASE}/api/challenges`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ creator, opponent, set_id: setId }),
  });
  if (!response.ok) throw new Error("Could not create challenge");
  return response.json();
}

export async function acceptChallenge(challengeId, username) {
  const response = await fetch(`${API_BASE}/api/challenges/${challengeId}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  if (!response.ok) throw new Error("Could not accept challenge");
  return response.json();
}

export async function declineChallenge(challengeId, username) {
  const response = await fetch(`${API_BASE}/api/challenges/${challengeId}/decline`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  if (!response.ok) throw new Error("Could not decline challenge");
  return response.json();
}

export async function getChallenge(challengeId, username) {
  const response = await fetch(`${API_BASE}/api/challenges/${challengeId}?username=${encodeURIComponent(username)}`);
  if (!response.ok) throw new Error("Could not load challenge");
  return response.json();
}

export async function submitChallenge(challengeId, username, answers) {
  const response = await fetch(`${API_BASE}/api/challenges/${challengeId}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, answers }),
  });
  if (!response.ok) throw new Error("Could not submit challenge answers");
  return response.json();
}
