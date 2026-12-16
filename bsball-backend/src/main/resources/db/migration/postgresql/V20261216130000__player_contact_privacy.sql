ALTER TABLE bs_player ADD COLUMN IF NOT EXISTS contact_phone_public SMALLINT DEFAULT 1;
ALTER TABLE bs_player ADD COLUMN IF NOT EXISTS contact_email_public SMALLINT DEFAULT 1;
COMMENT ON COLUMN bs_player.contact_phone_public IS '联系电话是否对外展示：1=公开（默认），0=隐藏';
COMMENT ON COLUMN bs_player.contact_email_public IS '联系邮箱是否对外展示：1=公开（默认），0=隐藏';
