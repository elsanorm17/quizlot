ACHIEVEMENT_CATEGORIES = {
    "Number of challenges won": "challenges_won",
    "Number of quiz points accumulated": "points_accumulated",
    "Number of flashcard sets": "flashcard_sets",
    "Number of friends": "friends",
    "Number of quizzes attempted": "quizzes_attempted",
}


def award_eligible_achievements(cursor, user_id: int) -> None:
    """Insert any achievement unlocks supported by the user's current totals."""
    cursor.execute(
        """
        SELECT
            (SELECT COUNT(*) FROM challenges c WHERE c.status = 'completed'
                AND ((c.creator_id = %s AND c.creator_score > c.opponent_score)
                  OR (c.opponent_id = %s AND c.opponent_score > c.creator_score))) AS challenges_won,
            (SELECT COALESCE(SUM(qa.score), 0) FROM quizAttempts qa WHERE qa.user_id = %s) AS quiz_points,
            (SELECT COUNT(*) FROM flashcardSets fs WHERE fs.user_id = %s) AS flashcard_sets,
            (SELECT COUNT(*) FROM friends f WHERE f.user_id = %s OR f.friend_id = %s) AS friends,
            (SELECT COUNT(*) FROM quizAttempts qa WHERE qa.user_id = %s) AS quizzes_attempted
        """,
        (user_id, user_id, user_id, user_id, user_id, user_id, user_id),
    )
    totals = cursor.fetchone()
    metric_by_reference = {
        "Number of challenges won": totals["challenges_won"],
        "Number of quiz points accumulated": totals["quiz_points"],
        "Number of flashcard sets": totals["flashcard_sets"],
        "Number of friends": totals["friends"],
        "Number of quizzes attempted": totals["quizzes_attempted"],
    }

    cursor.execute("SELECT achievement_id, requirement, reference_point FROM achievements")
    for achievement in cursor.fetchall():
        if metric_by_reference[achievement["reference_point"]] >= achievement["requirement"]:
            cursor.execute(
                "INSERT IGNORE INTO userAchievements (user_id, achievement_id) VALUES (%s, %s)",
                (user_id, achievement["achievement_id"]),
            )