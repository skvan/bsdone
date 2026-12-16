ALTER TABLE bs_player ADD COLUMN IF NOT EXISTS contact_phone_public SMALLINT DEFAULT 1;
ALTER TABLE bs_player ADD COLUMN IF NOT EXISTS contact_email_public SMALLINT DEFAULT 1;
-- Hibernate ddl-auto:update 可能先建出无默认值的空列，导致上行 ADD COLUMN IF NOT EXISTS 空转：
-- 回填存量空值并显式设置默认值，保证与实体默认「1=公开」一致。
UPDATE bs_player SET contact_phone_public = 1 WHERE contact_phone_public IS NULL;
UPDATE bs_player SET contact_email_public = 1 WHERE contact_email_public IS NULL;
ALTER TABLE bs_player ALTER COLUMN contact_phone_public SET DEFAULT 1;
ALTER TABLE bs_player ALTER COLUMN contact_email_public SET DEFAULT 1;
COMMENT ON COLUMN bs_player.contact_phone_public IS '联系电话是否对外展示：1=公开（默认），0=隐藏';
COMMENT ON COLUMN bs_player.contact_email_public IS '联系邮箱是否对外展示：1=公开（默认），0=隐藏';
