import 'dotenv/config';
import app from './app.js';
import { connectDatabase } from './config/database.js';

const PORT = process.env.PORT || 5000;

async function startServer() {
  await connectDatabase(process.env.MONGODB_URI);

  app.listen(PORT, () => {
    console.log(`Promet backend listening on port ${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error.message);
  process.exit(1);
});
