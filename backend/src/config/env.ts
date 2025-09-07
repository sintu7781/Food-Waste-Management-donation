import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

const config = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: process.env.PORT ? parseInt(process.env.PORT, 10) : 5000,
  databaseUrl: process.env.DATABASE_URL as string,
  accessTokenSecret: process.env.ACCESS_TOKEN_SECRET || "supersecret",
  accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRY || "15m",
  refreshTokenSecret: process.env.REFRESH_TOKEN_SECRET || "refreshsecret",
  refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRY || "7d",
  clientUrl: process.env.CLIENT_URL || "http://localhost:5173",
};

export default config;
