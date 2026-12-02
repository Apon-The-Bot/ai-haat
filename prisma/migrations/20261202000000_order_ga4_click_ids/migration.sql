-- Additive, nullable columns only: existing orders are unaffected.
-- Rollback: ALTER TABLE `orders` DROP COLUMN `fbclid`, DROP COLUMN `gclid`, DROP COLUMN `ga4ClientId`, DROP COLUMN `ga4SessionId`, DROP COLUMN `ga4PurchaseSentAt`;

ALTER TABLE `orders`
    ADD COLUMN `fbclid` VARCHAR(255) NULL,
    ADD COLUMN `gclid` VARCHAR(255) NULL,
    ADD COLUMN `ga4ClientId` VARCHAR(64) NULL,
    ADD COLUMN `ga4SessionId` VARCHAR(64) NULL,
    ADD COLUMN `ga4PurchaseSentAt` DATETIME(3) NULL;

CREATE INDEX `orders_utmSource_utmCampaign_idx` ON `orders`(`utmSource`, `utmCampaign`);
CREATE INDEX `orders_gclid_idx` ON `orders`(`gclid`);
CREATE INDEX `orders_fbclid_idx` ON `orders`(`fbclid`);
