-- Run once on databases created before setExplorations was added.
CREATE TABLE IF NOT EXISTS setExplorations (
    user_id BIGINT UNSIGNED NOT NULL,
    set_id BIGINT UNSIGNED NOT NULL,
    explored_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, set_id),
    CONSTRAINT fk_set_explorations_user FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    CONSTRAINT fk_set_explorations_set FOREIGN KEY (set_id) REFERENCES flashcardSets(set_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- Preserve sets users have already encountered through an existing quiz attempt.
INSERT IGNORE INTO setExplorations (user_id, set_id)
SELECT DISTINCT user_id, set_id FROM quizAttempts;
