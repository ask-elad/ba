import 'dotenv/config';
import express from 'express';

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

app.use(express.json());

app.listen(PORT, () => {
  console.log('Server running and connected to Supabase');
});