import type { Query } from "../query";

export const appRole = "loop_app";

export const passRole = "loop_pass";

const loopGrants = [
  `grant usage on schema public to ${appRole}`,
  `grant select, insert on person, person_key, thread to ${appRole}`,
  `grant select, insert, update on browser_saved_profile, browser_saved_item to ${appRole}`,
  `grant select, insert on browser_saved_op to ${appRole}`,
  `grant select, insert, update on item, setting to ${appRole}`,
  `grant select, insert, update, delete on connection, statement to ${appRole}`,
  `grant select, insert, delete on file to ${appRole}`,
  `grant update (name, input_seq, purge_pending, lost_at, lost_reported_at) on file to ${appRole}`,
  `grant select, insert on workspace, memory, app, app_version, app_comment, environment to ${appRole}`,
  `grant select, insert, delete on memory_file, app_viewer, app_receipt, device to ${appRole}`,
  `grant update (backup, repo, base_ref, base_sha, revision, updated_at, bytes) on workspace to ${appRole}`,
  `grant update (scope_id, scope_by, read, read_by, source, agreed, always_seq, always_rev, links, state, state_at, replaced_by, seq, purge_pending) on memory to ${appRole}`,
  `grant update (slug, title, visibility, version, shared_version, updated_at, taken_down_at, taken_down_reason, purge_pending) on app to ${appRole}`,
  `grant update (shared_at) on app_version to ${appRole}`,
  `grant update (seen_at) on app_viewer to ${appRole}`,
  `grant update (name, exec, seen_at) on device to ${appRole}`,
  `grant update (target, version, updated_at) on environment to ${appRole}`,
  `grant select, insert, update on app_slug_hold to ${appRole}`,
  `grant update (resolved_at, fixed_in_version, adopted_seq) on app_comment to ${appRole}`,
  `grant select, insert, update on signal, signal_runs to ${appRole}`,
  `grant select, insert, update on sub_thread, sub_agent_run to ${appRole}`,
  `grant select, insert, update, delete on note, note_change to ${appRole}`,
  `grant select, insert, update, delete on run_checkpoint to ${appRole}`,
  `grant select, insert, delete on note_save_receipt to ${appRole}`,
  `grant select, insert, update on thread_subscription to ${appRole}`,
  `grant select, insert, update, delete on feedback to ${appRole}`,
  `grant select, insert, update on mac_release, server_deploy to ${appRole}`,
  `grant update (plan, plan_until, terms_version, terms_at, deleting_at, auth_user_id) on person to ${appRole}`,
  `grant update (seq_floor) on person to ${appRole}`,
  `grant update (purge_epoch, search_epoch) on person to ${appRole}`,
  `grant select, insert, update on usage, purge_job, voice_use to ${appRole}`,
  `grant select, insert, update on sweep_state to ${appRole}`,
  `grant select, insert, update, delete on import_object, orphan_seen, history_archive to ${appRole}`,
  `grant select, insert, delete on history_member to ${appRole}`,
  `grant select, insert, update, delete on search_snapshot to ${appRole}`,
  `grant select, insert, update, delete on pending_bytes, push_subscription, apns_device to ${appRole}`,
  `grant insert on app_report to ${appRole}`,
  `grant select, insert, update, delete on "user", "session", "account", "verification" to ${appRole}`,
  `grant usage on schema public to ${passRole}`,
  `grant select, insert, update, delete on pass_item, pass_value, pass_use, pass_grant, pass_device_key, pass_recovery to ${passRole}`,
  `grant select, insert, delete on passkey_vault to ${passRole}`,
  `grant update (key_epoch) on passkey_vault to ${passRole}`,
  `grant select, insert on passkey_device to ${passRole}`,
  `grant update (revoked_at) on passkey_device to ${passRole}`,
  `grant select, insert on passkey_record to ${passRole}`,
  `grant update (revision, key_epoch, writer_id, envelope, tombstone, signature) on passkey_record to ${passRole}`,
  `grant select, insert on passkey_rotation to ${passRole}`,
  `grant select on person, "user", "session", "account" to ${passRole}`,
  `grant select (person_id, id, secret_hash) on device to ${passRole}`,
  `grant execute on function pass_person_open(uuid) to ${passRole}`,
];

const moveGrants = [
  `grant update (importing, import_budget) on person to ${appRole}`,
  `grant update (item_id) on thread to ${appRole}`,
  `grant select (person_id) on pass_item, pass_value, pass_grant, pass_use to ${appRole}`,
  `grant execute on function move_adopt_person(uuid, uuid, bigint) to ${appRole}`,
  `grant execute on function move_person_importing(uuid) to ${appRole}, ${passRole}`,
];

export async function withLoopRoles(query: Query): Promise<void> {
  await query(`create role ${appRole}`);
  await query(`create role ${passRole}`);

  for (const grant of [...loopGrants, ...moveGrants]) await query(grant);
}

export async function actAs(query: Query, role: string): Promise<void> {
  await query("reset role");
  await query(`set role ${role}`);
}
