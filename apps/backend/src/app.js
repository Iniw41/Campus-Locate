import express from 'express';
import cors from 'cors';
import { config } from './config/index.js';
import routes from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();
app.use(cors({ origin: config.corsOrigins }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use('/api/v1', routes);
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    name: 'Campus Locate API',
    database: 'Supabase (PostgreSQL)',
    endpoints: {
      userLogin: '/api/v1/user/auth/login (POST)',
      adminLogin: '/api/v1/admin/auth/login (POST)',
      lostAndFound: '/api/v1/{user|admin}/lost-and-found',
      announcements: '/api/v1/{user|admin}/announcements',
      events: '/api/v1/{user|admin}/events',
      consultations: '/api/v1/{user|admin}/consultations',
      queue: '/api/v1/{user|admin}/queue',
      notifications: '/api/v1/{user|admin}/notifications'
    }
  });
});
app.use(errorHandler);
export default app;
