import 'dotenv/config';
import express, { Request, Response } from 'express';
import swaggerUi from 'swagger-ui-express';
import openapiDocument from './openapi.json';
import { supabase } from './supabase';
import { requireAuth, AuthenticatedRequest } from './middleware/auth';

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

app.use(express.json());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiDocument));

app.post('/auth/signup', async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ error: 'email and password are required' });
    return;
  }

  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }

  res.status(201).json({ user: data.user });
});

app.post('/auth/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    res.status(400).json({ error: 'email and password are required' });
    return;
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    res.status(401).json({ error: 'Invalid login credentials' });
    return;
  }

  res.status(200).json({
    access_token: data.session?.access_token,
    refresh_token: data.session?.refresh_token,
    user: data.user,
  });
});

app.post('/auth/logout', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const { error } = await supabase.auth.signOut();

  if (error) {
    res.status(400).json({ error: error.message });
    return;
  }

  res.status(204).send();
});

app.get('/public/info', (req: Request, res: Response) => {
  res.status(200).json({ message: 'Welcome stranger! This info is public.' });
});

app.get('/protected/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json({ user: req.user });
});

app.get('/protected/dashboard', requireAuth, (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json({ message: `Welcome to your dashboard, ${req.user?.email}` });
});

app.listen(PORT, () => {
  console.log('Server running and connected to Supabase');
});