-- Additive and nullable: existing orders are unaffected.
-- Rollback: ALTER TABLE `orders` DROP COLUMN `attributionData`;

ALTER TABLE `orders` ADD COLUMN `attributionData` JSON NULL;
