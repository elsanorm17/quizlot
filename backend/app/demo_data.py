DEMO_SETS = [
    {"set_id": 1, "title": "Computer Science Basics", "description": "Quick fundamentals review", "question_count": 12, "owner": "quizlot"},
    {"set_id": 2, "title": "Biology: The Cell", "description": "Organelles and cell processes", "question_count": 18, "owner": "studybuddy"},
    {"set_id": 3, "title": "World Geography", "description": "Countries, capitals, and landmarks", "question_count": 15, "owner": "mapmaven"},
]
DEMO_CARDS = {
    1: [
        {"question_num": 1, "question": "What does CPU stand for?", "answer": "Central Processing Unit", "difficulty": "easy"},
        {"question_num": 2, "question": "What is a variable?", "answer": "A named location used to store a value", "difficulty": "easy"},
        {"question_num": 3, "question": "What does HTML describe?", "answer": "The structure and content of a web page", "difficulty": "easy"},
    ],
    2: [
        {"question_num": 1, "question": "What is the powerhouse of the cell?", "answer": "The mitochondrion", "difficulty": "easy"},
        {"question_num": 2, "question": "What controls what enters and leaves a cell?", "answer": "The cell membrane", "difficulty": "medium"},
        {"question_num": 3, "question": "Where is DNA stored in a eukaryotic cell?", "answer": "The nucleus", "difficulty": "easy"},
    ],
    3: [
        {"question_num": 1, "question": "What is the capital of Japan?", "answer": "Tokyo", "difficulty": "easy"},
        {"question_num": 2, "question": "Which is the largest ocean?", "answer": "The Pacific Ocean", "difficulty": "easy"},
        {"question_num": 3, "question": "What is the longest river in South America?", "answer": "The Amazon River", "difficulty": "medium"},
    ],
    4: [
        {"question_num": 1, "question": "What does the mean describe?", "answer": "The arithmetic average of a set of values", "difficulty": "easy"},
        {"question_num": 2, "question": "What is the median?", "answer": "The middle value in an ordered data set", "difficulty": "easy"},
        {"question_num": 3, "question": "What does standard deviation measure?", "answer": "How spread out values are from the mean", "difficulty": "medium"},
    ],
}
DEMO_FRIENDS = [
    {"username": "mayamakes", "email": "maya@example.com", "points": 420},
    {"username": "jb_reads", "email": "jordan@example.com", "points": 285},
    {"username": "samstudies", "email": "sam@example.com", "points": 190},
]
DEMO_REQUESTS = [
    {"username": "alexlearns", "email": "alex@example.com", "points": 155},
    {"username": "priyaprep", "email": "priya@example.com", "points": 230},
]
DEMO_CHALLENGES = [
    {
        "id": 101,
        "set_id": 2,
        "creator": "mayamakes",
        "status": "pending",
        "category": "BIOLOGY: THE CELL",
        "title": "Cell showdown",
        "description": "An incoming demo invite. Accept it to try the challenge quiz.",
        "questions": len(DEMO_CARDS[2]),
        "opponent": {"username": "quizlot", "email": "quizlot@example.com"},
    },
    {
        "id": 102,
        "set_id": 1,
        "creator": "quizlot",
        "status": "accepted",
        "category": "COMPUTER SCIENCE BASICS",
        "title": "Code corner (demo match)",
        "description": "Play the quiz; the demo opponent finishes automatically so you can see the comparison.",
        "questions": len(DEMO_CARDS[1]),
        "opponent": {"username": "jb_reads", "email": "jordan@example.com"},
        "demo_opponent_answers": {
            1: "Central Processing Unit",
            2: "not a variable",
            3: "The structure and content of a web page",
        },
    },
    {
        "id": 103,
        "set_id": 3,
        "creator": "quizlot",
        "status": "completed",
        "category": "WORLD GEOGRAPHY",
        "title": "Around the world",
        "description": "A completed demo match with per-question results.",
        "questions": len(DEMO_CARDS[3]),
        "opponent": {"username": "samstudies", "email": "sam@example.com"},
    },
]
DEMO_CHALLENGE_ATTEMPTS = {
    103: {
        "quizlot": {1: True, 2: True, 3: False},
        "samstudies": {1: False, 2: True, 3: True},
    },
}
DEMO_SET_EXPLORATIONS = {}
DEMO_QUIZ_ATTEMPTS = []
DEMO_LEADERBOARD = [
    {"username": "joe_cool", "points": 420},
    {"username": "charlieBrown", "points": 285},
    {"username": "woodstock", "points": 190},
    {"username": "quizlot", "points": 120},
    {"username": "shaq", "points": 95},
    {"username": "aaron", "points": 70},
]
DEMO_ACHIEVEMENTS = [
    {"achievement_id": 1, "name": "Set explorer", "description": "Attempted your first study set.", "requirement": 1, "category": "sets_attempted"},
    {"achievement_id": 2, "name": "Curious mind", "description": "Attempted five study sets.", "requirement": 5, "category": "sets_attempted"},
    {"achievement_id": 3, "name": "Point collector", "description": "Accumulated 100 points.", "requirement": 100, "category": "points_accumulated"},
    {"achievement_id": 4, "name": "Challenge champion", "description": "Won your first challenge.", "requirement": 1, "category": "challenges_won"},
    {"achievement_id": 5, "name": "Friendly face", "description": "Made your first friend.", "requirement": 1, "category": "friends"},
    {"achievement_id": 6, "name": "Set maker", "description": "Created your first study set.", "requirement": 1, "category": "sets_created"},
]
DEMO_USER_ACHIEVEMENTS = [
    {"user_id": 1, "achievement_id": 1},
    {"user_id": 1, "achievement_id": 2},
    {"user_id": 1, "achievement_id": 3},
    {"user_id": 1, "achievement_id": 4},
    {"user_id": 1, "achievement_id": 5},
    {"user_id": 1, "achievement_id": 6},
]
DEMO_USERS = [
    {"user_id": 1, "username": "joe_cool", "email": "joe@example.com", "points": 420},
    {"user_id": 2, "username": "charlieBrown", "email": "charlie@example.com", "points": 285},
    {"user_id": 3, "username": "woodstock", "email": "woodstock@example.com", "points": 190},
    {"user_id": 4, "username": "quizlot", "email": "quizlot@example.com", "points": 120},
    {"user_id": 5, "username": "shaq", "email": "shaq@example.com", "points": 95},
    {"user_id": 6, "username": "aaron", "email": "aaron@example.com", "points": 70},
]
