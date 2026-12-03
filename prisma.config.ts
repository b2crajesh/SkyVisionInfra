import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

dotenv.config({ path: "server/.env" });

export default defineConfig({
  schema: "server/prisma/schema.prisma",
});
