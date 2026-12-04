import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";
import type { Query } from "../../src/query";

export function startCluster() {
  const bin =
    process.env.PGBIN ?? execFileSync("pg_config", ["--bindir"], { encoding: "utf8" }).trim();

  const directory = mkdtempSync("/tmp/anyknown-storage-");
  const data = join(directory, "data");
  const ctl = join(bin, "pg_ctl");
  const user = "storage_test";

  const close = () => {
    if (existsSync(join(data, "postmaster.pid")))
      execFileSync(ctl, ["-D", data, "-m", "fast", "-w", "stop"]);

    rmSync(directory, { recursive: true });
  };

  try {
    execFileSync(join(bin, "initdb"), [
      "-D",
      data,
      "-U",
      user,
      "-E",
      "UTF8",
      "--no-locale",
      "--auth-local=trust",
      "--auth-host=reject",
    ]);
    execFileSync(ctl, [
      "-D",
      data,
      "-l",
      join(directory, "postgres.log"),
      "-o",
      `-c listen_addresses='' -k ${directory} -p 5432`,
      "-w",
      "start",
    ]);
  } catch (error) {
    close();
    throw error;
  }

  const connect = async () => {
    const client = new Client({
      host: directory,
      port: 5432,
      database: "postgres",
      user,
      ssl: false,
      statement_timeout: 10000,
    });

    await client.connect();

    const query: Query = async <Row>(sql: string, params?: unknown[]) =>
      (await client.query(sql, params)).rows as Row[];

    return { query, close: () => client.end() };
  };

  return { connect, close };
}
