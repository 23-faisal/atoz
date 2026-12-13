import "dotenv/config";
import app from "./app.js";
import connectMongoDB from "./config/connectDB.js";

const port = process.env.PORT || 3000;

app.listen(port, async () => {
  console.log(`${process.env.NODE_ENV} server is running at port ${port}`);
  await connectMongoDB();
});
