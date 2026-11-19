export const liveOwner = `select id from person where id = $1 and deleting_at is null for share`;
