-- Allow guest (no account) EPS ORDER attempts. Guest attempts store NULL userId.
-- NOT APPLIED to production: apply only after explicit approval.
ALTER TABLE `eps_payment_attempts` MODIFY `userId` VARCHAR(191) NULL;
