-- Cloud SQL Studio version of authorization_and_leaderboard_migration.sql.
-- Select the `quizlot` database in Cloud SQL Studio.
-- IMPORTANT: Do NOT click Run for this entire file. Run the setup section, then
-- select and Run each complete CREATE PROCEDURE / CREATE TRIGGER block separately.
-- Cloud SQL Studio does not support the mysql-client DELIMITER command.
-- Before running, enable the instance flag log_bin_trust_function_creators=on.

-- Setup: run this section first.
CREATE ROLE IF NOT EXISTS 'quizlot_app'@'%';
DROP PROCEDURE IF EXISTS GetLeaderboard;
DROP TRIGGER IF EXISTS update_points_after_quiz;
DROP TRIGGER IF EXISTS check_flashcardSets_insert;
DROP TRIGGER IF EXISTS check_flashcardSets_update;
DROP TRIGGER IF EXISTS check_flashcardSets_delete;
DROP TRIGGER IF EXISTS check_flashcards_insert;
DROP TRIGGER IF EXISTS check_flashcards_update;
DROP TRIGGER IF EXISTS check_flashcards_delete;
DROP TRIGGER IF EXISTS check_friends_delete;
DROP TRIGGER IF EXISTS check_friendRequests_update;

-- Select this complete CREATE PROCEDURE statement and click Run selected.
CREATE PROCEDURE GetLeaderboard(IN result_limit INT UNSIGNED)
BEGIN
    SELECT user_id, username, points
    FROM users
    ORDER BY points DESC, username ASC
    LIMIT result_limit;
END;

-- Select each complete CREATE TRIGGER statement (from CREATE through END;) and
-- click Run selected. Do not select multiple routine blocks at once.
CREATE TRIGGER update_points_after_quiz
AFTER INSERT ON quizAttempts
FOR EACH ROW
BEGIN
    UPDATE users
    SET points = points + NEW.score
    WHERE user_id = NEW.user_id;
END;

CREATE TRIGGER check_flashcardSets_insert
BEFORE INSERT ON flashcardSets
FOR EACH ROW
BEGIN
    IF @current_user_id IS NULL OR NEW.user_id <> @current_user_id THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cannot create a flashcard set for another user';
    END IF;
END;

CREATE TRIGGER check_flashcardSets_update
BEFORE UPDATE ON flashcardSets
FOR EACH ROW
BEGIN
    IF @current_user_id IS NULL
       OR OLD.user_id <> @current_user_id
       OR NEW.user_id <> OLD.user_id THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cannot update another user''s flashcard set';
    END IF;
END;

CREATE TRIGGER check_flashcardSets_delete
BEFORE DELETE ON flashcardSets
FOR EACH ROW
BEGIN
    IF @current_user_id IS NULL OR OLD.user_id <> @current_user_id THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cannot delete another user''s flashcard set';
    END IF;
END;

CREATE TRIGGER check_flashcards_insert
BEFORE INSERT ON flashcards
FOR EACH ROW
BEGIN
    IF @current_user_id IS NULL OR NOT EXISTS (
        SELECT 1
        FROM flashcardSets
        WHERE set_id = NEW.set_id
          AND user_id = @current_user_id
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cannot create a flashcard in another user''s set';
    END IF;
END;

CREATE TRIGGER check_flashcards_update
BEFORE UPDATE ON flashcards
FOR EACH ROW
BEGIN
    IF @current_user_id IS NULL
       OR NOT EXISTS (
            SELECT 1
            FROM flashcardSets
            WHERE set_id = OLD.set_id
              AND user_id = @current_user_id
       )
       OR NOT EXISTS (
            SELECT 1
            FROM flashcardSets
            WHERE set_id = NEW.set_id
              AND user_id = @current_user_id
       ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cannot update another user''s flashcard';
    END IF;
END;

CREATE TRIGGER check_flashcards_delete
BEFORE DELETE ON flashcards
FOR EACH ROW
BEGIN
    IF @current_user_id IS NULL OR NOT EXISTS (
        SELECT 1
        FROM flashcardSets
        WHERE set_id = OLD.set_id
          AND user_id = @current_user_id
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cannot delete another user''s flashcard';
    END IF;
END;

CREATE TRIGGER check_friends_delete
BEFORE DELETE ON friends
FOR EACH ROW
BEGIN
    IF @current_user_id IS NULL
       OR (OLD.user_id <> @current_user_id AND OLD.friend_id <> @current_user_id) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'You cannot delete this friendship';
    END IF;
END;

CREATE TRIGGER check_friendRequests_update
BEFORE UPDATE ON friendRequests
FOR EACH ROW
BEGIN
    IF @current_user_id IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Authenticated user context is required';
    END IF;

    IF NEW.sender_id <> OLD.sender_id OR NEW.receiver_id <> OLD.receiver_id THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cannot change sender or receiver';
    END IF;

    IF OLD.sender_id = @current_user_id
       AND (
            OLD.status IN ('pending', 'cancelled', 'declined')
            OR (OLD.status = 'accepted' AND NOT EXISTS (
                SELECT 1
                FROM friends
                WHERE user_id = LEAST(OLD.sender_id, OLD.receiver_id)
                  AND friend_id = GREATEST(OLD.sender_id, OLD.receiver_id)
            ))
       )
       AND NEW.status IN ('pending', 'cancelled') THEN
        SET NEW.status = NEW.status;
    ELSEIF OLD.receiver_id = @current_user_id
       AND OLD.status = 'pending'
       AND NEW.status IN ('accepted', 'declined') THEN
        SET NEW.status = NEW.status;
    ELSE
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Unauthorized friend request status change';
    END IF;
END;

-- Grants: run this section after all CREATE PROCEDURE / CREATE TRIGGER blocks.
-- Triggers execute with their definer's privileges; use a persistent DBA to create them.
GRANT SELECT ON quizlot.* TO 'quizlot_app'@'%';
GRANT INSERT, UPDATE ON quizlot.users TO 'quizlot_app'@'%';
GRANT INSERT, DELETE ON quizlot.friends TO 'quizlot_app'@'%';
GRANT INSERT, UPDATE ON quizlot.friendRequests TO 'quizlot_app'@'%';
GRANT INSERT, UPDATE, DELETE ON quizlot.flashcardSets TO 'quizlot_app'@'%';
GRANT INSERT, UPDATE, DELETE ON quizlot.flashcards TO 'quizlot_app'@'%';
GRANT INSERT ON quizlot.quizAttempts TO 'quizlot_app'@'%';
GRANT INSERT, DELETE ON quizlot.questionResponses TO 'quizlot_app'@'%';
GRANT INSERT ON quizlot.setExplorations TO 'quizlot_app'@'%';
GRANT INSERT, UPDATE, DELETE ON quizlot.challenges TO 'quizlot_app'@'%';
GRANT INSERT ON quizlot.challengeAttempts TO 'quizlot_app'@'%';
GRANT INSERT ON quizlot.challengeResponses TO 'quizlot_app'@'%';
GRANT INSERT ON quizlot.userAchievements TO 'quizlot_app'@'%';
GRANT EXECUTE ON PROCEDURE quizlot.GetLeaderboard TO 'quizlot_app'@'%';

-- Optional: replace the placeholders and run these to grant the role to backend DB_USER.
-- GRANT 'quizlot_app'@'%' TO '<DB_USER>'@'<DB_USER_HOST>';
-- SET DEFAULT ROLE 'quizlot_app'@'%' TO '<DB_USER>'@'<DB_USER_HOST>';
