BEGIN;
SET LOCAL lock_timeout = '5s';

DROP TABLE IF EXISTS "pushSubscription";
DELETE FROM "rateLimit" WHERE "key" LIKE 'push-test:%';

COMMIT;
