-- Manual habit ordering (additive).
ALTER TABLE habits ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;
