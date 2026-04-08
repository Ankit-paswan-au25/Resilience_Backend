-- CreateTable
CREATE TABLE `Event` (
    `id` CHAR(36) NOT NULL,
    `payload` JSON NOT NULL,
    `targetUrl` VARCHAR(191) NOT NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'FAILED', 'SUCCESS', 'DLQ') NOT NULL DEFAULT 'PENDING',
    `attemptCount` INTEGER NOT NULL DEFAULT 0,
    `nextRetryAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
