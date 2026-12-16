ALTER TABLE bs_player ADD COLUMN IF NOT EXISTS gender INTEGER;
COMMENT ON COLUMN bs_player.gender IS '性别：0=未知/未填，1=男，2=女；非必填';
