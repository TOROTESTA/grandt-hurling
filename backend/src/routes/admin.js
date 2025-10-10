import { pool } from "../db.js";
import { parse } from "csv-parse";

function pick(obj, key, defVal) {
  return Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : defVal;
}

async function getScoreRules() {
  const r = await pool.query("SELECT value FROM configurations WHERE key = 'score_rules'");
  return r.rows[0] ? r.rows[0].value : { try:5, conversion:2, tackle:0.5, yellow_card:-1, motm:3 };
}

function calcScore(rules, p) {
  const R = rules || {};
  let s = 0;
  s += (pick(p, "tries", 0) * pick(R, "try", 5));
  s += (pick(p, "conversions", 0) * pick(R, "conversion", 2));
  s += (pick(p, "tackles", 0) * pick(R, "tackle", 0.5));
  s -= (pick(p, "yellow_cards", 0) * (pick(R, "yellow_card", 1) * -1)); // ojo: value ya es -1
  if (p.motm) s += pick(R, "motm", 3);
  return s;
}

export default async function adminRoutes(fastify) {
  // --------- CRUD mínimo de jugadores ---------
  fastify.post("/players", async function(req, reply) {
    const b = req.body || {};
    if (!b.full_name) return reply.code(400).send({ error: "Falta full_name" });
    const ins = await pool.query(
      "INSERT INTO players(full_name, team, position) VALUES($1,$2,$3) RETURNING *",
      [b.full_name, b.team || null, b.position || null]
    );
    return ins.rows[0];
  });

  fastify.get("/players", async function() {
    const q = await pool.query("SELECT * FROM players ORDER BY id ASC");
    return q.rows;
  });

  fastify.delete("/players/:id", async function(req, reply) {
    const id = req.params.id;
    const del = await pool.query("DELETE FROM players WHERE id=$1", [id]);
    if (del.rowCount === 0) return reply.code(404).send({ error: "Jugador no encontrado" });
    return { message: "Jugador eliminado" };
  });

  // --------- CONFIG ---------
  fastify.get("/config/score_rules", async function() {
    const rules = await getScoreRules();
    return { key: "score_rules", value: rules };
  });

  fastify.put("/config/score_rules", async function(req, reply) {
    const body = req.body;
    if (!body || typeof body !== "object") return reply.code(400).send({ error: "Body debe ser JSON" });
    await pool.query(
      "INSERT INTO configurations(key, value, updated_at) VALUES('score_rules', $1, now()) " +
      "ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value, updated_at=now()",
      [body]
    );
    return { message: "Reglas actualizadas", value: body };
  });

  // --------- CSV upload (multipart/form-data) ---------
  await fastify.register((await import("@fastify/multipart")).default);

  fastify.post("/admin/upload-csv", async function(req, reply) {
    const parts = req.parts();
    let processed = 0, inserted = 0, updated = 0, failed = 0;

    for await (const part of parts) {
      if (part.type !== "file" || part.fieldname !== "file") continue;

      const rows = [];
      const parser = part.file.pipe(parse({
        bom: true,
        columns: true,
        skip_empty_lines: true,
        trim: true
      }));

      for await (const rec of parser) {
        rows.push(rec);
      }

      for (const r of rows) {
        processed++;
        try {
          const player_id = Number(r.player_id);
          const match_date = r.match_date;
          const tries = Number(r.tries || 0);
          const conversions = Number(r.conversions || 0);
          const tackles = Number(r.tackles || 0);
          const yellow_cards = Number(r.yellow_cards || 0);
          const motm = String(r.motm || "").toLowerCase() === "true";

          await pool.query(
            "INSERT INTO match_performances(player_id, match_date, tries, conversions, tackles, yellow_cards, motm, raw_payload) " +
            "VALUES($1,$2,$3,$4,$5,$6,$7,$8) " +
            "ON CONFLICT (player_id, match_date) DO UPDATE SET " +
            "tries=EXCLUDED.tries, conversions=EXCLUDED.conversions, tackles=EXCLUDED.tackles, " +
            "yellow_cards=EXCLUDED.yellow_cards, motm=EXCLUDED.motm, raw_payload=EXCLUDED.raw_payload",
            [player_id, match_date, tries, conversions, tackles, yellow_cards, motm, r]
          );
          inserted++;
        } catch (e) {
          failed++;
        }
      }
    }

    return { message: "CSV procesado", processed, inserted, updated, failed };
  });

  // --------- Compute week ---------
  fastify.post("/admin/compute-week", async function(req, reply) {
    const b = req.body || {};
    const week_date = b.week_date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(week_date || "")) return reply.code(400).send({ error: "week_date inválido" });

    const rules = await getScoreRules();

    const perf = await pool.query(
      "SELECT player_id, SUM(tries) AS tries, SUM(conversions) AS conversions, " +
      "SUM(tackles) AS tackles, SUM(yellow_cards) AS yellow_cards, BOOL_OR(motm) AS motm " +
      "FROM match_performances WHERE match_date = $1 GROUP BY player_id",
      [week_date]
    );

    const scoreByPlayer = new Map();
    for (const r of perf.rows) {
      const p = {
        tries: Number(r.tries || 0),
        conversions: Number(r.conversions || 0),
        tackles: Number(r.tackles || 0),
        yellow_cards: Number(r.yellow_cards || 0),
        motm: !!r.motm
      };
      scoreByPlayer.set(r.player_id, calcScore(rules, p));
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const teams = await client.query("SELECT id FROM fantasy_teams");
      for (const t of teams.rows) {
        const roster = await client.query(
          "SELECT player_id FROM team_players WHERE fantasy_team_id=$1",
          [t.id]
        );
        let total = 0;
        for (const row of roster.rows) total += scoreByPlayer.get(row.player_id) || 0;
        await client.query(
          "INSERT INTO weekly_scores(fantasy_team_id, week_date, points) VALUES($1,$2,$3) " +
          "ON CONFLICT (fantasy_team_id, week_date) DO UPDATE SET points = EXCLUDED.points",
          [t.id, week_date, total]
        );
      }
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK"); throw e;
    } finally {
      client.release();
    }

    return { message: "Puntajes semanales calculados", week_date };
  });

  // --------- Standings ---------
  fastify.get("/standings", async function(req, reply) {
    const week_date = req.query ? req.query.week_date : null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(week_date || "")) return reply.code(400).send({ error: "week_date inválido" });

    const q = await pool.query(
      "SELECT ft.id AS team_id, ft.name, u.display_name, ws.points " +
      "FROM weekly_scores ws " +
      "JOIN fantasy_teams ft ON ft.id = ws.fantasy_team_id " +
      "JOIN users u ON u.id = ft.user_id " +
      "WHERE ws.week_date = $1 " +
      "ORDER BY ws.points DESC, ft.id ASC",
      [week_date]
    );
    return q.rows;
  });
}