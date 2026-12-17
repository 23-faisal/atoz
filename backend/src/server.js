import app from "./app.js";
import connectMongoDB from "./config/connectDB.js";
import { loadSslCommerzConfig } from "./config/sslcommerz.js";
import { validateTrustProxy } from "./config/trustProxy.js";

export async function startServer({
  connect = connectMongoDB,
  serverApp = app,
  port = process.env.PORT || 3000,
  validateProxyConfig = () => validateTrustProxy(process.env.TRUST_PROXY),
  validatePaymentConfig = () => loadSslCommerzConfig(),
} = {}) {
  // Fail fast: reject unsafe proxy settings and incomplete payment credentials.
  validateProxyConfig();
  validatePaymentConfig();

  await connect();

  return serverApp.listen(port, () => {
    console.log(`${process.env.NODE_ENV} server is running at port ${port}`);
  });
}
