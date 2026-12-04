-- Run once on databases created with the previous schema.sql achievement columns.
-- Existing unlock rows are rebuilt lazily from user statistics when profiles load.
ALTER TABLE achievements
    MODIFY COLUMN requirement INT NOT NULL,
    ADD COLUMN reference_point ENUM(
        'Number of challenges won',
        'Number of quiz points accumulated',
        'Number of flashcard sets',
        'Number of friends',
        'Number of quizzes attempted'
    ) NULL;

UPDATE achievements
SET reference_point = CASE category
    WHEN 'challenges_won' THEN 'Number of challenges won'
    WHEN 'points_accumulated' THEN 'Number of quiz points accumulated'
    WHEN 'friends' THEN 'Number of friends'
    WHEN 'sets_created' THEN 'Number of flashcard sets'
    WHEN 'sets_attempted' THEN 'Number of quizzes attempted'
    ELSE 'Number of quizzes attempted'
END;

ALTER TABLE achievements
    MODIFY COLUMN reference_point ENUM(
        'Number of challenges won',
        'Number of quiz points accumulated',
        'Number of flashcard sets',
        'Number of friends',
        'Number of quizzes attempted'
    ) NOT NULL,
    DROP COLUMN category;

-- Replace the former catalog with the supplied achievement definitions.
-- userAchievements rows cascade-delete and are re-awarded from actual statistics.
DELETE FROM achievements;

INSERT INTO achievements (achievement_id, name, description, requirement, reference_point) VALUES
    (1, 'First Quiz Attempt', 'Attempted Their First Quiz', 1, 'Number of quizzes attempted'),
    (2, 'Take a Break', 'Attempt a quiz 20 times', 20, 'Number of quizzes attempted'),
    (3, '100 Points', 'Accumulated 100 Points', 100, 'Number of quiz points accumulated'),
    (4, '250 Points', 'Accumulated 250 Points', 250, 'Number of quiz points accumulated'),
    (5, 'Challenge Winner', 'Win your first challenge', 1, 'Number of challenges won'),
    (6, 'Destroyer', 'Win 10 challenges', 10, 'Number of challenges won'),
    (7, 'Make Your First Friend', 'Accept a friend request or have your request accepted', 1, 'Number of friends'),
    (8, 'Double Digits', 'Made 10 Friends', 10, 'Number of friends'),
    (9, 'First Steps', 'Make your first flashcard set', 1, 'Number of flashcard sets'),
    (10, 'Creator', 'Make 5 flashcard sets', 10, 'Number of flashcard sets');