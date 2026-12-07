-- Apply to existing Quizlot databases before deploying the backend change.
-- Quiz attempts are append-only, so points are awarded when an attempt is inserted.
CREATE TRIGGER update_points_after_quiz
AFTER INSERT ON quizAttempts
FOR EACH ROW
    UPDATE users
    SET points = points + NEW.score
    WHERE user_id = NEW.user_id;
