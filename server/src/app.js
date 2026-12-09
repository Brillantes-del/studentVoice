import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import healthRouter from './routes/health.js';
import meRouter from './routes/me.js';
import adminRouter from './routes/admin.js';
import studentReportsRouter from './routes/studentReports.js';
import trackRouter from './routes/track.js';
import lookupsRouter from './routes/lookups.js';
import personnelRouter from './routes/personnel.js';
import notificationsRouter from './routes/notifications.js';
import { notFound, errorHandler } from './middleware/errors.js';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', config.trustProxy);
app.use(helmet());
app.use(
  cors({
    origin: config.corsOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '100kb' }));

app.use('/api', healthRouter);
app.use('/api', meRouter);
app.use('/api/admin', adminRouter);
app.use('/api/reports', studentReportsRouter);
app.use('/api/track', trackRouter);
app.use('/api/lookups', lookupsRouter);
app.use('/api/personnel', personnelRouter);
app.use('/api/notifications', notificationsRouter);

app.use(notFound);
app.use(errorHandler);
