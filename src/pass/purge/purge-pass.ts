import type { Query } from "../../query";

const statement = `with closing as (select id from person where id = $1 and deleting_at is not null),
  gone_grant as (delete from pass_grant where person_id in (select id from closing)),
  gone_use as (delete from pass_use where person_id in (select id from closing)),
  gone_value as (delete from pass_value where person_id in (select id from closing)),
  gone_item as (delete from pass_item where person_id in (select id from closing)),
  gone_device_key as (delete from pass_device_key where person_id in (select id from closing)),
  gone_recovery as (delete from pass_recovery where person_id in (select id from closing)),
  gone_passkey_vault as (delete from passkey_vault where person_id in (select id from closing))
  select count(*)::int as closing from closing`;

export async function purgePass(
  query: Query,
  personId: string,
): Promise<"purged" | "not-deleting"> {
  const [{ closing }] = await query<{ closing: number }>(statement, [personId]);

  return closing > 0 ? "purged" : "not-deleting";
}
