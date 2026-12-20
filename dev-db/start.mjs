// Local Postgres for development, for machines without Docker or Homebrew Postgres.
// Usage: npm start (in dev-db/). Data lives in dev-db/data (git-ignored).
import EmbeddedPostgres from "embedded-postgres"
import { existsSync } from "node:fs"

const dataDir = new URL("./data", import.meta.url).pathname
const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: "postgres",
  password: "postgres",
  port: 5432,
  persistent: true,
})

if (!existsSync(dataDir)) {
  await pg.initialise()
}
await pg.start()
console.log("Postgres running on postgres://postgres:postgres@localhost:5432")

const stop = async () => {
  await pg.stop()
  process.exit(0)
}
process.on("SIGINT", stop)
process.on("SIGTERM", stop)
setInterval(() => {}, 1 << 30)
