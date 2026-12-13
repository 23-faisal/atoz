import app from "./app.js";
import connectMongoDB from "./config/connectDB.js";

export async function startServer({
  connect = connectMongoDB,
  serverApp = app,
  port = process.env.PORT || 3000,
} = {}) {
  await connect();

  return serverApp.listen(port, () => {
    console.log(`${process.env.NODE_ENV} server is running at port ${port}`);
  });
}
