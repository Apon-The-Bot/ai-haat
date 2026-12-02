-- Additive only: new table plus nullable Order columns. No drops, truncates or type changes.
-- Rollback: DROP TABLE `payment_webhook_events`; ALTER TABLE `orders` DROP COLUMN `paymentVerifiedAt`, DROP COLUMN `deliveryLockToken`, DROP COLUMN `deliveryAttemptedAt`, DROP COLUMN `deliveryLastError`;

ALTER TABLE `orders`
    ADD COLUMN `paymentVerifiedAt` DATETIME(3) NULL,
    ADD COLUMN `deliveryLockToken` VARCHAR(64) NULL,
    ADD COLUMN `deliveryAttemptedAt` DATETIME(3) NULL,
    ADD COLUMN `deliveryLastError` VARCHAR(500) NULL;

CREATE TABLE `payment_webhook_events` (
    `id` VARCHAR(191) NOT NULL,
    `provider` VARCHAR(40) NOT NULL,
    `externalEventId` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NULL,
    `status` VARCHAR(16) NOT NULL DEFAULT 'received',
    `payloadHash` VARCHAR(64) NOT NULL,
    `rawPayload` JSON NULL,
    `errorMessage` VARCHAR(500) NULL,
    `receivedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `processedAt` DATETIME(3) NULL,

    UNIQUE INDEX `payment_webhook_events_provider_externalEventId_key`(`provider`, `externalEventId`),
    INDEX `payment_webhook_events_orderId_idx`(`orderId`),
    INDEX `payment_webhook_events_status_receivedAt_idx`(`status`, `receivedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
