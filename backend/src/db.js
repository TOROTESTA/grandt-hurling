import pg from "pg";
const { Pool } = pg;

const connectionString =
  process.env.DATABASE_URL ||
  "postgres://rugby_admin:rugby_pass@localhost:5432/grandt_rugby";

export const pool = new Pool({ connectionString });

export async function initDbWithRetries(retries = 10, delayMs = 2000) {
  for (let i = 1; i <= retries; i++) {
    try {
      const client = await pool.connect();
      try {
        // Esquema completo
        await client.query(
          "CREATE TABLE IF NOT EXISTS users (" +
          "  id SERIAL PRIMARY KEY," +
          "  email VARCHAR(255) UNIQUE NOT NULL," +
          "  display_name VARCHAR(120)," +
          "  created_at TIMESTAMP DEFAULT now()" +
          ");" +

          "CREATE TABLE IF NOT EXISTS players (" +
          "  id SERIAL PRIMARY KEY," +
          "  full_name VARCHAR(150) NOT NULL," +
          "  team VARCHAR(100)," +
          "  position VARCHAR(50)," +
          "  created_at TIMESTAMP DEFAULT now()" +
          ");" +

          "CREATE TABLE IF NOT EXISTS fantasy_teams (" +
          "  id SERIAL PRIMARY KEY," +
          "  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE," +
          "  name VARCHAR(100) NOT NULL," +
          "  created_at TIMESTAMP DEFAULT now()," +
          "  CONSTRAINT ux_fantasy_teams_user_name UNIQUE (user_id, name)" +
          ");" +

          "CREATE TABLE IF NOT EXISTS team_players (" +
          "  id SERIAL PRIMARY KEY," +
          "  fantasy_team_id INT NOT NULL REFERENCES fantasy_teams(id) ON DELETE CASCADE," +
          "  player_id INT NOT NULL REFERENCES players(id) ON DELETE RESTRICT," +
          "  added_at TIMESTAMP DEFAULT now()," +
          "  CONSTRAINT ux_team_players_unique UNIQUE (fantasy_team_id, player_id)" +
          ");" +

          "CREATE TABLE IF NOT EXISTS match_performances (" +
          "  id SERIAL PRIMARY KEY," +
          "  player_id INT NOT NULL REFERENCES players(id) ON DELETE CASCADE," +
          "  match_date DATE NOT NULL," +
          "  tries INT DEFAULT 0," +
          "  conversions INT DEFAULT 0," +
          "  tackles INT DEFAULT 0," +
          "  yellow_cards INT DEFAULT 0," +
          "  motm BOOLEAN DEFAULT FALSE," +
          "  raw_payload JSONB DEFAULT '{}'::jsonb," +
          "  created_at TIMESTAMP DEFAULT now()" +
          ");" +

          "CREATE INDEX IF NOT EXISTS ix_perf_player_date " +
          "  ON match_performances(player_id, match_date);" +

          "DO $$ BEGIN " +
          "  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename='match_performances' AND indexname='ux_perf_player_date') THEN " +
          "    CREATE UNIQUE INDEX ux_perf_player_date ON match_performances(player_id, match_date);" +
          "  END IF; " +
          "END $$;" +

          "CREATE TABLE IF NOT EXISTS weekly_scores (" +
          "  id SERIAL PRIMARY KEY," +
          "  fantasy_team_id INT NOT NULL REFERENCES fantasy_teams(id) ON DELETE CASCADE," +
          "  week_date DATE NOT NULL," +
          "  points NUMERIC(8,2) DEFAULT 0," +
          "  created_at TIMESTAMP DEFAULT now()," +
          "  CONSTRAINT ux_weekly_scores_team_date UNIQUE (fantasy_team_id, week_date)" +
          ");" +

          "CREATE TABLE IF NOT EXISTS configurations (" +
          "  key TEXT PRIMARY KEY," +
          "  value JSONB NOT NULL," +
          "  updated_at TIMESTAMP DEFAULT now()" +
          ");"
        );

        // Seed reglas si no existe
        await client.query(
          "INSERT INTO configurations(key, value) " +
          "VALUES ('score_rules', '{\"try\":5,\"conversion\":2,\"tackle\":0.5,\"yellow_card\":-1,\"motm\":3}') " +
          "ON CONFLICT (key) DO NOTHING;"
        );

        console.log("DB conectada y esquema Fantasy listo");
        return;
      } finally {
        client.release();
      }
    } catch (err) {
      const msg = (err && (err.code || err.message)) ? (err.code || err.message) : "unknown";
      console.log("Retry " + i + "/" + retries + " waiting for DB (" + msg + ")");
      if (i === retries) throw err;
      await new Promise(function (resolve) { setTimeout(resolve, delayMs); });
    }
  }
}