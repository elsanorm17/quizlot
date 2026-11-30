-- Apply to existing Quizlot databases to enable challenge attempts and scoring.
CREATE TABLE IF NOT EXISTS challengeAttempts (
    challenge_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    num_correct INT UNSIGNED NOT NULL DEFAULT 0,
    completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (challenge_id, user_id),
    CONSTRAINT fk_challenge_attempts_challenge FOREIGN KEY (challenge_id) REFERENCES challenges(challenge_id) ON DELETE CASCADE,
    CONSTRAINT fk_challenge_attempts_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS challengeResponses (
    challenge_id BIGINT UNSIGNED NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    set_id BIGINT UNSIGNED NOT NULL,
    question_num INT UNSIGNED NOT NULL,
    is_correct BOOLEAN NOT NULL,
    PRIMARY KEY (challenge_id, user_id, question_num),
    CONSTRAINT fk_challenge_responses_attempt FOREIGN KEY (challenge_id, user_id)
        REFERENCES challengeAttempts(challenge_id, user_id) ON DELETE CASCADE,
    CONSTRAINT fk_challenge_responses_flashcard FOREIGN KEY (set_id, question_num)
        REFERENCES flashcards(set_id, question_num)
) ENGINE=InnoDB;
