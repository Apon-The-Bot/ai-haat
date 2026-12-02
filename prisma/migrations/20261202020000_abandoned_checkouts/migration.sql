-- Additive only: two new tables, nothing existing is altered.
-- Rollback: DROP TABLE `marketing_opt_outs`; DROP TABLE `abandoned_checkouts`;

CREATE TABLE `abandoned_checkouts` (
    `id` VARCHAR(191) NOT NULL,
    `recoveryToken` VARCHAR(64) NOT NULL,
    `sessionKey` VARCHAR(128) NULL,
    `userId` VARCHAR(191) NULL,
    `customerName` VARCHAR(191) NULL,
    `customerEmail` VARCHAR(191) NULL,
    `customerPhone` VARCHAR(20) NULL,
    `cartSnapshot` JSON NOT NULL,
    `totalBdt` DOUBLE NOT NULL,
    `couponCode` VARCHAR(64) NULL,
    `status` VARCHAR(24) NOT NULL DEFAULT 'active',
    `convertedOrderId` VARCHAR(191) NULL,
    `remindedAt` DATETIME(3) NULL,
    `reminderCount` INTEGER NOT NULL DEFAULT 0,
    `recoveredAt` DATETIME(3) NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `abandoned_checkouts_recoveryToken_key`(`recoveryToken`),
    INDEX `abandoned_checkouts_sessionKey_idx`(`sessionKey`),
    INDEX `abandoned_checkouts_userId_idx`(`userId`),
    INDEX `abandoned_checkouts_customerEmail_idx`(`customerEmail`),
    INDEX `abandoned_checkouts_customerPhone_idx`(`customerPhone`),
    INDEX `abandoned_checkouts_status_expiresAt_idx`(`status`, `expiresAt`),
    INDEX `abandoned_checkouts_status_updatedAt_idx`(`status`, `updatedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `marketing_opt_outs` (
    `id` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NULL,
    `phone` VARCHAR(20) NULL,
    `source` VARCHAR(64) NULL,
    `optedOutAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `marketing_opt_outs_email_key`(`email`),
    UNIQUE INDEX `marketing_opt_outs_phone_key`(`phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
