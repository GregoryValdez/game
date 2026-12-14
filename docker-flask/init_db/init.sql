CREATE TABLE game (
    id SERIAL PRIMARY KEY,
    title VARCHAR(120) NOT NULL,
    genre VARCHAR(80),
    platform VARCHAR(80)
);

INSERT INTO game (id, title, genre, platform) VALUES
    (1, 'Zelda', 'Adventure', 'Nintendo Switch'),
    (3, 'Call of Duty: Black Ops 7', 'First-person shooter', 'Xbox'),
    (4, 'Mario Kart World', 'Racing', 'Nintendo Switch 2'),
    (5, 'Grand Theft Auto', 'Action-adventure', 'Playstation 5'),
    (6, 'Midnight Club: Los Angeles', 'Racing', 'Xbox 360'),
    (7, 'Street Fighter 6', 'Fighting', 'Xbox Series X');
    

-- Explicit ids don't advance the SERIAL counter; move it past the highest id
-- so the next INSERT from the app doesn't collide.
SELECT setval('game_id_seq', (SELECT MAX(id) FROM game));
