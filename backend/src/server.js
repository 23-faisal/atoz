import app from "./app.js";
import connectMongoDB from "./config/connectDB.js";
import { loadSslCommerzConfig } from "./config/sslcommerz.js";

export async function startServer({
  connect = connectMongoDB,
  serverApp = app,
  port = process.env.PORT || 3000,
  validatePaymentConfig = () => loadSslCommerzConfig(),
} = {}) {
  // Fail fast: do not accept requests when payment credentials are incomplete.
  validatePaymentConfig();

  await connect();

  return serverApp.listen(port, () => {
    console.log(`${process.env.NODE_ENV} server is running at port ${port}`);
  });
}
