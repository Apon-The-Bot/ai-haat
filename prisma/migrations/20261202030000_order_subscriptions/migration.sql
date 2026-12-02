-- Additive and nullable: duration_days stays NULL for existing rows (= non-expiring).
-- Rollback: DROP TABLE `order_subscriptions`; ALTER TABLE `variations` DROP COLUMN `durationDays`; ALTER TABLE `products` DROP COLUMN `durationDays`;

ALTER TABLE `variations` ADD COLUMN `durationDays` INTEGER NULL;
ALTER TABLE `products` ADD COLUMN `durationDays` INTEGER NULL;

CREATE TABLE `order_subscriptions` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `orderItemId` VARCHAR(191) NULL,
    `productId` VARCHAR(191) NOT NULL,
    `variantId` VARCHAR(191) NULL,
    `userId` VARCHAR(191) NULL,
    `customerName` VARCHAR(191) NULL,
    `customerEmail` VARCHAR(191) NULL,
    `customerPhone` VARCHAR(20) NULL,
    `productTitle` VARCHAR(191) NOT NULL,
    `variantTitle` VARCHAR(191) NULL,
    `durationDays` INTEGER NOT NULL,
    `startsAt` DATETIME(3) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `renewalToken` VARCHAR(64) NOT NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'active',
    `renewedOrderId` VARCHAR(191) NULL,
    `reminderPreSentAt` DATETIME(3) NULL,
    `reminderDueSentAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `order_subscriptions_orderItemId_key`(`orderItemId`),
    UNIQUE INDEX `order_subscriptions_renewalToken_key`(`renewalToken`),
    INDEX `order_subscriptions_orderId_idx`(`orderId`),
    INDEX `order_subscriptions_productId_idx`(`productId`),
    INDEX `order_subscriptions_variantId_idx`(`variantId`),
    INDEX `order_subscriptions_userId_idx`(`userId`),
    INDEX `order_subscriptions_customerEmail_idx`(`customerEmail`),
    INDEX `order_subscriptions_customerPhone_idx`(`customerPhone`),
    INDEX `order_subscriptions_status_expiresAt_idx`(`status`, `expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
