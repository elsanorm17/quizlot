import { useEffect, useRef, useState } from "react";
import { BookOpen, LockKeyhole, Search, Swords, Trophy, Users, Sparkles } from "lucide-react";
import { acceptChallenge, acceptFriendRequest as acceptFriendRequestApi, cancelFriendRequest, createChallenge, createStudySet, declineChallenge, declineFriendRequest as declineFriendRequestApi, deleteStudySet, getAchievements, getChallenge, getChallenges, getCurrentUser, getFriends, getLeaderboard, getStudySet, getStudySets, getUser, logOut, recordSetExploration, removeFriend as removeFriendApi, sendFriendRequest, submitChallenge, submitQuizAttempt, updateStudySet } from "./api.js";
import AuthDialog from "./components/AuthDialog.jsx";
import FriendsPage from "./pages/FriendsPage.jsx";
import LeaderboardPage from "./pages/LeaderboardPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import StudySetsPage from "./pages/StudySetsPage.jsx";
import SetDetailsPage from "./pages/SetDetailsPage.jsx";
import ChallengesPage from "./pages/ChallengesPage.jsx";
import SetEditorPage from "./pages/SetEditorPage.jsx";
import StudyPage from "./pages/StudyPage.jsx";
import QuizPage from "./pages/QuizPage.jsx";
import ChallengePage from "./pages/ChallengePage.jsx";

const starterSets = [
  {
    set_id: 1,
    title: "Computer Science Basics",
    description: "The building blocks of code",
    question_count: 12,
    owner: "quizlot",
    color: "peach",
  },
  {
    set_id: 2,
    title: "Biology: The Cell",
    description: "Organelles, processes & more",
    question_count: 18,
    owner: "studybuddy",
    color: "pink",
  },
  {
    set_id: 3,
    title: "World Geography",
    description: "A little trip around the world",
    question_count: 15,
    owner: "mapmaven",
    color: "yellow",
    cards: [
      { question_num: 1, question: "What is the capital of Japan?", answer: "Tokyo", difficulty: "easy" },
      { question_num: 2, question: "Which is the largest ocean?", answer: "The Pacific Ocean", difficulty: "easy" },
      { question_num: 3, question: "What is the longest river in South America?", answer: "The Amazon River", difficulty: "medium" },
    ],
  },
  {
    set_id: 4,
    title: "Intro to Statistics",
    description: "Make sense of the numbers",
    question_count: 20,
    owner: "numbersnerd",
    color: "orange",
    cards: [
      { question_num: 1, question: "What does the mean describe?", answer: "The arithmetic average of a set of values", difficulty: "easy" },
      { question_num: 2, question: "What is the median?", answer: "The middle value in an ordered data set", difficulty: "easy" },
      { question_num: 3, question: "What does standard deviation measure?", answer: "How spread out values are from the mean", difficulty: "medium" },
    ],
  },
];
const starterChallenges = [
  {
    id: 1,
    status: "incoming",
    statusLabel: "Waiting for you",
    category: "BIOLOGY",
    title: "Cell showdown",
    description: "Who knows their organelles best?",
    questions: 10,
    time: "2h left",
    from: { username: "joe_cool", color: "pink" },
  },
  {
    id: 2,
    status: "active",
    statusLabel: "In progress",
    category: "GEOGRAPHY",
    title: "Around the world",
    description: "A quick trip through countries and capitals.",
    questions: 15,
    time: "You are up",
    opponent: { username: "mapmaven", color: "yellow" },
  },
  {
    id: 3,
    status: "active",
    statusLabel: "In progress",
    category: "COMPUTER SCIENCE",
    title: "Code corner",
    description: "Fundamentals, logic, and a little friendly rivalry.",
    questions: 12,
    time: "Yesterday",
    opponent: { username: "studybuddy", color: "peach" },
  },
  {
    id: 4,
    status: "completed",
    statusLabel: "Completed",
    category: "MATH",
    title: "Numbers game",
    description: "A close match from start to finish.",
    questions: 10,
    result: "8–7",
    opponent: { username: "numbersnerd", color: "orange" },
  },
];
const starterLeaderboard = [
  { username: "joe_cool", points: 420, color: "pink" },
  { username: "charlieBrown", points: 285, color: "yellow" },
  { username: "woodstock", points: 190, color: "peach" },
  { username: "quizlot", points: 120, color: "orange" },
  { username: "shaq", points: 95, color: "pink" },
  { username: "aaron", points: 70, color: "yellow" },
];
const friendColors = ["pink", "yellow", "peach", "orange"];
const navigationItems = [
  ["Discover", Search],
  ["My study sets", BookOpen],
  ["Friends", Users],
  ["Challenges", Swords],
  ["Leaderboard", Trophy],
];
const setColors = ["peach", "pink", "yellow", "orange"];
const PAGE_STORAGE_KEY = "quizlot:last-page";

function readSavedPage() {
  const defaultPage = { activeTab: "Discover", view: "tab" };
  try {
    const savedPage = JSON.parse(window.sessionStorage.getItem(PAGE_STORAGE_KEY) || "null");
    if (!savedPage || typeof savedPage !== "object") return defaultPage;
    const activeTab = navigationItems.some(([label]) => label === savedPage.activeTab)
      ? savedPage.activeTab
      : defaultPage.activeTab;

    if (savedPage.view === "profile" && typeof savedPage.username === "string") {
      return { ...savedPage, activeTab };
    }
    if (["set", "study", "quiz"].includes(savedPage.view) && savedPage.set?.set_id) {
      return { ...savedPage, activeTab };
    }
    if (savedPage.view === "edit" && savedPage.set && typeof savedPage.set === "object") {
      return { ...savedPage, activeTab };
    }
    if (savedPage.view === "challenge" && savedPage.session?.challenge?.id) {
      return { ...savedPage, activeTab };
    }
    return { ...defaultPage, activeTab };
  } catch {
    return defaultPage;
  }
}

export default function App() {
  const [initialPage] = useState(readSavedPage);
  const [currentUserData, setCurrentUserData] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authDialog, setAuthDialog] = useState(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const currentUser = currentUserData?.username || null;
  const [sets, setSets] = useState([]);
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState(initialPage.activeTab);
  const [notice, setNotice] = useState("");
  const [apiStatus, setApiStatus] = useState("connecting");
  const [friendFilter, setFriendFilter] = useState("All friends");
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loadedChallenges, setLoadedChallenges] = useState([]);
  const [outgoingRequests, setOutgoingRequests] = useState([]);
  const [leaderboard, setLeaderboard] = useState(starterLeaderboard);
  const [achievements, setAchievements] = useState(initialPage.achievements || []);
  const [profileUser, setProfileUser] = useState(initialPage.profileUser || null);
  const [profileUserLoading, setProfileUserLoading] = useState(false);
  const [profileUserError, setProfileUserError] = useState("");
  const [profileUsername, setProfileUsername] = useState(initialPage.view === "profile" ? initialPage.username : null);
  const [selectedSet, setSelectedSet] = useState(initialPage.view === "set" ? initialPage.set : null);
  const [studyingSet, setStudyingSet] = useState(initialPage.view === "study" ? initialPage.set : null);
  const [quizzingSet, setQuizzingSet] = useState(initialPage.view === "quiz" ? initialPage.set : null);
  const [challengeSession, setChallengeSession] = useState(initialPage.view === "challenge" ? initialPage.session : null);
  const [editingSet, setEditingSet] = useState(initialPage.view === "edit" ? initialPage.set : null);

  useEffect(() => {
    let savedPage = { activeTab, view: "tab" };
    if (challengeSession) savedPage = { ...savedPage, view: "challenge", session: challengeSession };
    else if (editingSet) savedPage = { ...savedPage, view: "edit", set: editingSet };
    else if (quizzingSet) savedPage = { ...savedPage, view: "quiz", set: quizzingSet };
    else if (studyingSet) savedPage = { ...savedPage, view: "study", set: studyingSet };
    else if (selectedSet) savedPage = { ...savedPage, view: "set", set: selectedSet };
    else if (profileUsername) {
      savedPage = { ...savedPage, view: "profile", username: profileUsername, profileUser, achievements };
    }

    try {
      window.sessionStorage.setItem(PAGE_STORAGE_KEY, JSON.stringify(savedPage));
    } catch {
      // Navigation still works if browser storage is disabled or full.
    }
  }, [activeTab, achievements, challengeSession, editingSet, profileUser, profileUsername, quizzingSet, selectedSet, studyingSet]);

  useEffect(() => {
    getCurrentUser()
      .then(setCurrentUserData)
      .catch(() => setCurrentUserData(null))
      .finally(() => setAuthLoading(false));
  }, []);

  useEffect(() => {
    if (!profileUsername) {
      setProfileUser(null);
      setProfileUserLoading(false);
      setProfileUserError("");
      setAchievements([]);
      return undefined;
    }

    let active = true;
    setProfileUser(null);
    setProfileUserLoading(true);
    setProfileUserError("");
    setAchievements([]);

    getUser(profileUsername)
      .then((user) => {
        if (active) setProfileUser(user);
      })
      .catch((error) => {
        if (active) {
          setProfileUser(null);
          setProfileUserError(error.message || "Could not load this profile.");
        }
      })
      .finally(() => {
        if (active) setProfileUserLoading(false);
      });
    getAchievements(profileUsername)
      .then(({ achievements: loadedAchievements }) => {
        if (active) setAchievements(loadedAchievements);
      })
      .catch(() => {
        if (active) setAchievements([]);
      });

    return () => {
      active = false;
    };
  }, [profileUsername]);

  useEffect(() => {
    if (!profileMenuOpen) return undefined;

    function closeProfileMenu(event) {
      if (!profileMenuRef.current?.contains(event.target)) setProfileMenuOpen(false);
    }

    function closeProfileMenuOnEscape(event) {
      if (event.key === "Escape") setProfileMenuOpen(false);
    }

    document.addEventListener("pointerdown", closeProfileMenu);
    document.addEventListener("keydown", closeProfileMenuOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeProfileMenu);
      document.removeEventListener("keydown", closeProfileMenuOnEscape);
    };
  }, [profileMenuOpen]);

  useEffect(() => {
    if (!currentUser) {
      setLoadedChallenges([]);
      return;
    }
    getUser(currentUser).then(setCurrentUserData).catch(() => {});
    getChallenges(currentUser).then(({ challenges: loaded }) => setLoadedChallenges(loaded || [])).catch(() => setLoadedChallenges([]));
  }, [currentUser]);

  function requireLogin(mode = "login") {
    setAuthDialog(mode);
  }

  async function handleLogout() {
    try {
      await logOut();
    } catch {
      // Clear the local session even if the API is temporarily unavailable.
    } finally {
      setCurrentUserData(null);
      setProfileUsername(null);
      setChallengeSession(null);
      setEditingSet(null);
      selectTab("Discover");
    }
  }

  useEffect(() => {
    getStudySets()
      .then(({ items, source }) => {
        if (source === "database") {
          setSets((items || []).map((item, index) => ({
            ...item,
            color: setColors[index % setColors.length],
          })));
          setApiStatus("connected");
          return;
        }

        setSets(items || starterSets);
        setApiStatus("demo");
      })
      .catch(() => {
        setSets(starterSets);
        setApiStatus("demo");
      });
  }, []);

  useEffect(() => {
    if (!currentUser) {
      setFriends([]);
      setRequests([]);
      setOutgoingRequests([]);
      return;
    }
    getFriends(currentUser)
      .then(({ friends: loadedFriends, requests: loadedRequests, outgoing_requests: loadedOutgoing = [] }) => {
        setFriends(loadedFriends.map((friend, i) => ({ ...friend, color: friendColors[i % friendColors.length] })));
        setRequests(loadedRequests.map((request, i) => ({ ...request, color: friendColors[(i + 1) % friendColors.length] })));
        setOutgoingRequests(loadedOutgoing.map((request, i) => ({ ...request, color: friendColors[i % friendColors.length] })));
      })
      .catch(() => {
        setFriends([]);
        setRequests([]);
        setOutgoingRequests([]);
      });
  }, [currentUser]);

  useEffect(() => {
    getLeaderboard(currentUser)
      .then(({ entries }) => {
        if (entries?.length) {
          setLeaderboard(entries.map((entry, index) => ({
            ...entry,
            color: friendColors[index % friendColors.length],
          })));
        }
      })
      .catch(() => setLeaderboard(starterLeaderboard));
  }, [currentUser]);

  function selectTab(tab) {
    setActiveTab(tab);
    setProfileUsername(null);
    setSelectedSet(null);
    setStudyingSet(null);
    setQuizzingSet(null);
    setChallengeSession(null);
    setEditingSet(null);
    setSearch("");
    setNotice("");
    setFriendFilter("All friends");
    setProfileUser(null);
  }

  function openProfile(username) {
    if (!username) return;
    setProfileUsername(username);
    setSelectedSet(null);
    setNotice("");
  }

  function openSet(set) {
    setEditingSet(null);
    setStudyingSet(null);
    setSelectedSet(set);
    setProfileUsername(null);
    setNotice("");
    getStudySet(set.set_id).then((details) => setSelectedSet((current) => current?.set_id === set.set_id ? { ...current, ...details } : current)).catch(() => {});
  }

  function openStudy(set) {
    setEditingSet(null);
    setSelectedSet(null);
    setStudyingSet(set);
    setQuizzingSet(null);
    setProfileUsername(null);
    setNotice("");
    if (currentUser) {
      recordSetExploration(set.set_id, currentUser)
        .then(({ explored_set_count }) => setCurrentUserData((user) => ({ ...user, explored_set_count })))
        .catch(() => {});
    }
    getStudySet(set.set_id).then((details) => setStudyingSet((current) => current?.set_id === set.set_id ? { ...current, ...details } : current)).catch(() => {});
  }

  function openQuiz(set) {
    setEditingSet(null);
    setSelectedSet(null);
    setStudyingSet(null);
    setQuizzingSet(set);
    setProfileUsername(null);
    setNotice("");
    getStudySet(set.set_id).then((details) => setQuizzingSet((current) => current?.set_id === set.set_id ? { ...current, ...details } : current)).catch(() => {});
  }

  async function completeQuiz(setId, answers) {
    const result = await submitQuizAttempt(currentUser, setId, answers);
    setCurrentUserData((user) => ({
      ...user,
      points: result.total_points,
      explored_set_count: result.explored_set_count,
    }));
    try {
      const { entries } = await getLeaderboard(currentUser);
      if (entries?.length) {
        setLeaderboard(entries.map((entry, index) => ({
          ...entry,
          color: friendColors[index % friendColors.length],
        })));
      }
    } catch {
      // Keep the last known leaderboard if a refresh is temporarily unavailable.
    }
    return result;
  }

  function openSetEditor(set = null) {
    if (!currentUser) {
      requireLogin("register");
      return;
    }
    setEditingSet(set || { owner: currentUser, title: "", description: "", color: "peach", cards: [{ question: "", answer: "", difficulty: "medium" }] });
    setSelectedSet(null);
    setProfileUsername(null);
    setNotice("");
  }

  function saveSet(setDraft) {
    const mutation = setDraft.set_id
      ? updateStudySet(setDraft.set_id, setDraft)
      : createStudySet(setDraft);
    return mutation.then((saved) => {
      const savedSet = {
        ...saved,
        color: setDraft.color || "peach",
        question_count: saved.question_count ?? setDraft.cards.length,
      };
      setSets((current) => current.some((set) => set.set_id === savedSet.set_id)
        ? current.map((set) => set.set_id === savedSet.set_id ? savedSet : set)
        : [savedSet, ...current]);
      setEditingSet(null);
      setSelectedSet(savedSet);
      setNotice("Study set saved.");
    });
  }

  async function deleteSet(set) {
    if (!window.confirm(`Delete "${set.title}"? This cannot be undone.`)) return;
    try {
      if (!set.localOnly) await deleteStudySet(set.set_id);
      setSets((current) => current.filter((item) => item.set_id !== set.set_id));
      setEditingSet(null);
      setSelectedSet(null);
      setNotice("Study set deleted.");
    } catch (error) {
      setNotice(error.message || "Could not delete study set.");
    }
  }

  function getProfileUser(username) {
    return friends.find((user) => user.username === username)
      || requests.find((user) => user.username === username)
      || leaderboard.find((user) => user.username === username)
      || { username, points: 0 };
  }

  async function requestFriend(username) {
    if (!currentUser) {
      requireLogin();
      return false;
    }
    try {
      const result = await sendFriendRequest(currentUser, username);
      const user = getProfileUser(username);
      if (result.status === "friends") {
        setFriends((current) => current.some((item) => item.username.toLowerCase() === username.toLowerCase()) ? current : [...current, user]);
      } else {
        setOutgoingRequests((current) => [...current.filter((item) => item.username.toLowerCase() !== username.toLowerCase()), user]);
      }
      return true;
    } catch (error) {
      setNotice(error.message || "Could not send friend request.");
      return false;
    }
  }

  async function removeFriendRequest(username) {
    try {
      await cancelFriendRequest(username);
      setOutgoingRequests((current) => current.filter((item) => item.username.toLowerCase() !== username.toLowerCase()));
    } catch (error) {
      setNotice(error.message || "Could not cancel friend request.");
    }
  }

  async function acceptFriendRequest(username) {
    try {
      await acceptFriendRequestApi(username);
      const request = requests.find((item) => item.username.toLowerCase() === username.toLowerCase());
      if (request) setFriends((current) => current.some((item) => item.username.toLowerCase() === username.toLowerCase()) ? current : [...current, request]);
      setRequests((current) => current.filter((item) => item.username.toLowerCase() !== username.toLowerCase()));
      setNotice(`@${username} is now in your friends list.`);
    } catch (error) {
      setNotice(error.message || "Could not accept friend request.");
    }
  }

  async function declineFriendRequest(username) {
    try {
      await declineFriendRequestApi(username);
      setRequests((current) => current.filter((item) => item.username.toLowerCase() !== username.toLowerCase()));
      setNotice(`Request from @${username} dismissed.`);
    } catch (error) {
      setNotice(error.message || "Could not decline friend request.");
    }
  }

  async function removeFriend(username) {
    if (!window.confirm(`Are you sure you want to unadd @${username}? They will be removed from your friends list.`)) return;
    try {
      await removeFriendApi(username);
      setFriends((current) => current.filter((item) => item.username.toLowerCase() !== username.toLowerCase()));
    } catch (error) {
      setNotice(error.message || "Could not remove friend.");
    }
  }

  function addChallenge(challenge) {
    setLoadedChallenges((current) => [challenge, ...current]);
  }

  async function refreshChallenges() {
    if (!currentUser) return;
    const { challenges: loaded } = await getChallenges(currentUser);
    setLoadedChallenges(loaded || []);
  }

  async function openChallenge(challenge) {
    try {
      const session = await getChallenge(challenge.id, currentUser);
      setChallengeSession({ ...session, challenge: { ...challenge, ...session.challenge } });
      setSelectedSet(null);
      setStudyingSet(null);
      setQuizzingSet(null);
      setEditingSet(null);
      setProfileUsername(null);
      setNotice("");
    } catch (error) {
      setNotice(error.message || "Could not open this challenge.");
    }
  }

  async function acceptChallengeInvite(challenge) {
    try {
      const { challenge: accepted } = await acceptChallenge(challenge.id, currentUser);
      await refreshChallenges();
      await openChallenge({ ...challenge, ...accepted });
    } catch (error) {
      setNotice(error.message || "Could not accept challenge.");
    }
  }

  async function declineChallengeInvite(challenge) {
    try {
      await declineChallenge(challenge.id, currentUser);
      setLoadedChallenges((current) => current.filter((item) => item.id !== challenge.id));
      await refreshChallenges();
      setNotice("Challenge declined.");
    } catch (error) {
      setNotice(error.message || "Could not decline challenge.");
    }
  }

  async function refreshChallengeSession() {
    const challenge = challengeSession?.challenge;
    if (!challenge) return null;
    const latest = await getChallenge(challenge.id, currentUser);
    setChallengeSession((current) => current ? { ...current, ...latest, challenge: { ...current.challenge, ...latest.challenge } } : current);
    if (latest.results) getUser(currentUser).then(setCurrentUserData).catch(() => {});
    return latest;
  }

  async function submitChallengeAnswers(answers) {
    const result = await submitChallenge(challengeSession.challenge.id, currentUser, answers);
    setChallengeSession((current) => current ? { ...current, ...result } : current);
    if (result.results) getUser(currentUser).then(setCurrentUserData).catch(() => {});
    await refreshChallenges();
    return result;
  }

  const currentUserAvatarColor = currentUser
    ? friends.find((friend) => friend.username === currentUser)?.color
      ?? leaderboard.find((entry) => entry.username === currentUser)?.color
      ?? friendColors[currentUser.length % friendColors.length]
    : friendColors[0];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={() => selectTab("Discover")} aria-label="Quizlot home">
          <span className="brand-mark">q</span><span>quizl<span className="brand-o">o</span>t</span>
        </a>
        <nav>
          {navigationItems.map(([label, Icon]) => (
            <button
              key={label}
              className={`nav-item ${activeTab === label ? "active" : ""}`}
              onClick={() => selectTab(label)}
            >
              <Icon size={18} strokeWidth={2.1} />
              <span>{label}</span>
              {label === "Leaderboard" && <span className="nav-spark">✦</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="profile">
            <button
              className="profile-trigger"
              type="button"
              title={currentUser ? "View your profile" : "Sign in to Quizlot"}
              aria-label={currentUser ? `View ${currentUser}'s profile` : "Sign in to Quizlot"}
              onClick={() => {
                setProfileMenuOpen(false);
                if (currentUser) openProfile(currentUser);
                else requireLogin("login");
              }}
            >
              {currentUser
                ? <div className={`friend-avatar user-avatar-sidebar ${currentUserAvatarColor}`} aria-hidden="true">{currentUser.slice(0, 2).toUpperCase()}</div>
                : <div className="avatar user-avatar-sidebar" aria-hidden="true"><Users size={16} /></div>}
              <div className="profile-text">
                <strong>{currentUser || "Guest"}</strong>
              </div>
            </button>
            <div className="profile-options" ref={profileMenuRef}>
              <button className="profile-options-trigger" type="button" title="Account options" aria-label="Account options" aria-haspopup="menu" aria-expanded={profileMenuOpen} onClick={() => setProfileMenuOpen((open) => !open)}>···</button>
              {profileMenuOpen && <div className="profile-dropdown" role="menu">
                {currentUser ? <>
                  <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); openProfile(currentUser); }}>View profile</button>
                  <button type="button" role="menuitem" onClick={() => { setProfileMenuOpen(false); handleLogout(); }}>Log out</button>
                </> : <>
                  <button type="button" role="menuitem" disabled={authLoading} onClick={() => { setProfileMenuOpen(false); requireLogin("login"); }}>{authLoading ? "Loading…" : "Log in"}</button>
                  <button type="button" role="menuitem" disabled={authLoading} onClick={() => { setProfileMenuOpen(false); requireLogin("register"); }}>Create account</button>
                </>}
              </div>}
            </div>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            quizlot <span>/</span> <b>{profileUsername ? `@${profileUsername}` : studyingSet ? studyingSet.title : selectedSet ? selectedSet.title : activeTab}</b>
          </div>
          <div className="top-actions">
            {currentUser ? <div className="points">
              <span>✦</span> {currentUserData?.points ?? 0} pts
            </div> : <div className="guest-actions">
              <button type="button" disabled={authLoading} onClick={() => requireLogin("login")}>{authLoading ? "Loading…" : "Log in"}</button>
              <button type="button" disabled={authLoading} onClick={() => requireLogin("register")}>Sign up</button>
            </div>}
            {currentUser && <button className={`friend-avatar user-avatar-small ${currentUserAvatarColor}`} title="Open your profile" aria-label={`Open ${currentUser}'s profile`} onClick={() => openProfile(currentUser)}>{currentUser.slice(0, 2).toUpperCase()}</button>}
          </div>
        </header>

        {challengeSession ? (
          <ChallengePage
            challenge={challengeSession.challenge}
            session={challengeSession}
            onBack={() => setChallengeSession(null)}
            onSubmit={submitChallengeAnswers}
            onRefresh={refreshChallengeSession}
          />
        ) : editingSet ? (
          <SetEditorPage
            set={editingSet}
            onCancel={() => {
              setEditingSet(null);
              if (editingSet.set_id) setSelectedSet(editingSet);
            }}
            onDelete={() => deleteSet(editingSet)}
            onSave={saveSet}
          />
        ) : quizzingSet ? (
          <QuizPage
            set={quizzingSet}
            onBack={() => {
              setQuizzingSet(null);
              setSelectedSet(quizzingSet);
            }}
            onQuizComplete={currentUser ? completeQuiz : null}
            authenticated={Boolean(currentUser)}
          />
        ) : studyingSet ? (
          <StudyPage
            set={studyingSet}
            onBack={() => {
              setStudyingSet(null);
              setSelectedSet(studyingSet);
            }}
          />
        ) : selectedSet ? (
          <SetDetailsPage
            set={selectedSet}
            currentUser={currentUser}
            onBack={() => setSelectedSet(null)}
            onOpenProfile={openProfile}
            onNotice={setNotice}
            onEdit={() => openSetEditor(selectedSet)}
            onStudy={() => openStudy(selectedSet)}
            onQuiz={() => openQuiz(selectedSet)}
          />
        ) : profileUsername ? (
          <ProfilePage
            username={profileUsername}
            isAuthenticated={Boolean(currentUser)}
            currentUsername={currentUser}
            profileLoading={profileUserLoading}
            profileError={profileUserError}
            backLabel={activeTab.toLowerCase()}
            user={profileUser}
            friends={friends}
            leaderboard={leaderboard}
            achievements={achievements}
            sets={sets}
            requests={requests}
            outgoingRequests={outgoingRequests}
            onBack={() => setProfileUsername(null)}
            onOpenProfile={openProfile}
            onOpenSet={openSet}
            onStudy={openStudy}
            onRequestFriend={requestFriend}
            onRemoveFriendRequest={removeFriendRequest}
            onAcceptFriendRequest={acceptFriendRequest}
            onDeclineFriendRequest={declineFriendRequest}
            onRemoveFriend={removeFriend}
          />
        ) : activeTab === "Friends" && !currentUser ? (
          <AuthRequired title="Friends" description="Log in or create an account to start connecting with others." onLogin={() => requireLogin("login")} onRegister={() => requireLogin("register")} />
        ) : activeTab === "Friends" ? (
          <FriendsPage
            currentUser={currentUser}
            friends={friends}
            requests={requests}
            search={search}
            setSearch={setSearch}
            friendFilter={friendFilter}
            setFriendFilter={setFriendFilter}
            notice={notice}
            setNotice={setNotice}
            onOpenProfile={openProfile}
            onRequestFriend={requestFriend}
            outgoingRequests={outgoingRequests}
            onAcceptFriendRequest={acceptFriendRequest}
            onDeclineFriendRequest={declineFriendRequest}
            onRemoveFriend={removeFriend}
            sets={sets}
            onCreateChallenge={createChallenge}
            onChallengeCreated={addChallenge}
          />
        ) : activeTab === "Leaderboard" ? (
          <LeaderboardPage entries={leaderboard} friends={friends} currentUser={currentUser} notice={notice} setNotice={setNotice} onOpenProfile={openProfile} onNavigate={selectTab} />
        ) : activeTab === "Challenges" && !currentUser ? (
          <AuthRequired title="Challenges" description="Log in or create an account to start challenging your friends." onLogin={() => requireLogin("login")} onRegister={() => requireLogin("register")} />
        ) : activeTab === "Challenges" ? (
          <ChallengesPage
            currentUser={currentUser}
            friends={friends}
            sets={sets}
            challenges={loadedChallenges}
            notice={notice}
            setNotice={setNotice}
            onOpenProfile={openProfile}
            onCreateChallenge={createChallenge}
            onChallengeCreated={addChallenge}
            onAccept={acceptChallengeInvite}
            onDecline={declineChallengeInvite}
            onStart={openChallenge}
            onViewResults={openChallenge}
          />
        ) : activeTab === "My study sets" && !currentUser ? (
          <AuthRequired title="My study sets" description="Log in to create an account to start building your own sets." onLogin={() => requireLogin("login")} onRegister={() => requireLogin("register")} />
        ) : (
          <StudySetsPage
            activeTab={activeTab}
            currentUser={currentUser}
            sets={sets}
            search={search}
            setSearch={setSearch}
            notice={notice}
            setNotice={setNotice}
            onOpenProfile={openProfile}
            onOpenSet={openSet}
            onStudy={openStudy}
            onCreateSet={() => openSetEditor()}
          />
        )}
        <footer><span>✿ Made for curious minds.</span><span className="api-status"><i className={apiStatus === "connected" ? "online" : ""}></i>{apiStatus === "connected" ? "API connected" : apiStatus === "demo" ? "Demo content · start the API to connect" : "Connecting to API…"}</span></footer>
      </main>
      {authDialog && <AuthDialog initialMode={authDialog} onClose={() => setAuthDialog(null)} onAuthenticated={(user) => { setCurrentUserData(user); setAuthDialog(null); }} />}
    </div>
  );
}

function AuthRequired({ title, description, onLogin, onRegister }) {
  return (
    <section className="auth-required">
      <LockKeyhole size={25} />
      <h2>{title}</h2>
      <p>{description}</p>
      <div className="guest-actions">
        <button type="button" onClick={onLogin}>Log in</button>
        <button type="button" onClick={onRegister}>Create account</button>
      </div>
    </section>
  );
}
