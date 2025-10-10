import Fastify from "fastify";
import cors from "@fastify/cors";
import { initDbWithRetries } from "./db.js";
import adminRoutes from "./routes/admin.js";

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: ["http://localhost:5173"],
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
});

app.get("/", async function() {
  return { message: "Gran DT Rugby API OK" };
});

await app.register(adminRoutes, { prefix: "/api" });

await initDbWithRetries();

const PORT = process.env.PORT || 3000;
const HOST = "0.0.0.0";

app.listen({ port: PORT, host: HOST })
  .then(function(){ console.log("API listening on http://" + HOST + ":" + PORT); })
  .catch(function(err){ app.log.error(err); process.exit(1); });