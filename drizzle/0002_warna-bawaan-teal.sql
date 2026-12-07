-- design.md: the default instansi colour moves from blue (#1d4ed8) to teal (#0f766e).
-- Only rows still on the old default change; the column default stays (a SQLite default change
-- would rebuild the table). New instansi get the colour from repo.tambahInstansi.
UPDATE `instansi` SET `warna_utama` = '#0f766e' WHERE `warna_utama` = '#1d4ed8';
