const API_BASE = import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? "http://localhost:8000" : "");

function apiFetch(url, options = {}) {
  return fetch(url, { ...options, credentials: "include" });
}

async function authRequest(path, payload) {
  const response = await apiFetch(`${API_BASE}/api/auth${path}`, payload
    ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) }
    : {});
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "Authentication request failed.");
  return data.user;
}

export function getCurrentUser() {
  return authRequest("/me");
}

export async function getAuthMode() {
  const response = await apiFetch(`${API_BASE}/api/auth/mode`);
  if (!response.ok) throw new Error("Could not load sign-in options.");
  return response.json();
}

export function logIn(identifier, password) {
  return authRequest("/login", { identifier, password });
}

export function registerAccount(username, email, password) {
  return authRequest("/register", { username, email, password });
}

export async function logOut() {
  const response = await apiFetch(`${API_BASE}/api/auth/logout`, { method: "POST" });
  if (!response.ok) throw new Error("Could not log out.");
}

export async function getUser(username) {
  const response = await apiFetch(`${API_BASE}/api/users/${encodeURIComponent(username)}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "Could not load user");
  return data;
}

export async function getStudySets() {
  const response = await apiFetch(`${API_BASE}/api/sets`);
  if (!response.ok) throw new Error("Could not load study sets");
  return response.json();
}

export async function getStudySet(setId) {
  const response = await apiFetch(`${API_BASE}/api/sets/${setId}`);
  if (!response.ok) throw new Error("Could not load study set");
  return response.json();
}

export async function deleteStudySet(setId) {
  const response = await apiFetch(`${API_BASE}/api/sets/${setId}`, { method: "DELETE" });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.detail || "Could not delete study set");
  }
}

export async function createStudySet(studySet) {
  const response = await apiFetch(`${API_BASE}/api/sets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(studySet),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "Could not save study set.");
  return data;
}

export async function updateStudySet(setId, studySet) {
  const response = await apiFetch(`${API_BASE}/api/sets/${setId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(studySet),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "Could not update study set.");
  return data;
}

export async function recordSetExploration(setId, username) {
  const response = await apiFetch(`${API_BASE}/api/sets/${setId}/explore`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  if (!response.ok) throw new Error("Could not record study set");
  return response.json();
}

export async function submitQuizAttempt(username, setId, answers) {
  const response = await apiFetch(`${API_BASE}/api/quiz-attempts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, set_id: setId, answers }),
  });
  if (!response.ok) throw new Error("Could not save quiz results");
  return response.json();
}

export async function getFriends(username) {
  const response = await apiFetch(`${API_BASE}/api/friends?username=${encodeURIComponent(username)}`);
  if (!response.ok) throw new Error("Could not load friends");
  return response.json();
}

export async function searchUsers(username, query) {
  const params = new URLSearchParams({ username, query });
  const response = await apiFetch(`${API_BASE}/api/users/search?${params}`);
  if (!response.ok) throw new Error("Could not search users");
  return response.json();
}

export async function sendFriendRequest(sender, receiver) {
  const response = await apiFetch(`${API_BASE}/api/friend-requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sender, receiver }),
  });
  if (!response.ok) throw new Error("Could not send friend request");
  return response.json();
}

async function friendAction(path, method, fallbackMessage) {
  const response = await apiFetch(`${API_BASE}${path}`, { method });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || fallbackMessage);
  return data;
}

export function acceptFriendRequest(sender) {
  return friendAction(`/api/friend-requests/${encodeURIComponent(sender)}/accept`, "POST", "Could not accept friend request.");
}

export function declineFriendRequest(sender) {
  return friendAction(`/api/friend-requests/${encodeURIComponent(sender)}/decline`, "POST", "Could not decline friend request.");
}

export function cancelFriendRequest(receiver) {
  return friendAction(`/api/friend-requests/${encodeURIComponent(receiver)}`, "DELETE", "Could not cancel friend request.");
}

export function removeFriend(username) {
  return friendAction(`/api/friends/${encodeURIComponent(username)}`, "DELETE", "Could not remove friend.");
}

export async function getLeaderboard(username) {
  const response = await apiFetch(`${API_BASE}/api/leaderboard?username=${encodeURIComponent(username || "")}`);
  if (!response.ok) throw new Error("Could not load leaderboard");
  return response.json();
}

export async function getAchievements(username) {
  const response = await apiFetch(`${API_BASE}/api/achievements?username=${encodeURIComponent(username)}`);
  if (!response.ok) throw new Error("Could not load achievements");
  return response.json();
}

export async function getChallenges(username) {
  const response = await apiFetch(`${API_BASE}/api/challenges?username=${encodeURIComponent(username)}`);
  if (!response.ok) throw new Error("Could not load challenges");
  return response.json();
}

export async function createChallenge(creator, opponent, setId) {
  const response = await apiFetch(`${API_BASE}/api/challenges`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ creator, opponent, set_id: setId }),
  });
  if (!response.ok) throw new Error("Could not create challenge");
  return response.json();
}

export async function acceptChallenge(challengeId, username) {
  const response = await apiFetch(`${API_BASE}/api/challenges/${challengeId}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  if (!response.ok) throw new Error("Could not accept challenge");
  return response.json();
}

export async function declineChallenge(challengeId, username) {
  const response = await apiFetch(`${API_BASE}/api/challenges/${challengeId}/decline`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  });
  if (!response.ok) throw new Error("Could not decline challenge");
  return response.json();
}

export async function getChallenge(challengeId, username) {
  const response = await apiFetch(`${API_BASE}/api/challenges/${challengeId}?username=${encodeURIComponent(username)}`);
  if (!response.ok) throw new Error("Could not load challenge");
  return response.json();
}

export async function submitChallenge(challengeId, username, answers) {
  const response = await apiFetch(`${API_BASE}/api/challenges/${challengeId}/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, answers }),
  });
  if (!response.ok) throw new Error("Could not submit challenge answers");
  return response.json();
}
