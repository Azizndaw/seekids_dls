import { Hono } from 'hono';
import { cors } from 'hono/cors';

import auth from './routes/auth';
import schools from './routes/schools';
import notes from './routes/notes';
import evaluations from './routes/evaluations';
import cours from './routes/cours';
import emargements from './routes/emargements';
import messages from './routes/messages';
import notifications from './routes/notifications';
import cantine from './routes/cantine';

import { authMiddleware } from './middleware/auth';

type Env = { Bindings: { DB: D1Database } };
const app = new Hono<Env>();

// --- CORS Configuration ---
// Permettre les requêtes depuis n'importe quel domaine ou depuis le port local
app.use(
    '*',
    cors({
        origin: (origin) => origin || '*',
        allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowHeaders: ['Content-Type', 'Authorization', 'X-School-Name', 'X-Academic-Year'],
        exposeHeaders: ['X-Academic-Year', 'Content-Length'],
        maxAge: 600,
        credentials: true,
    })
);

// Health check root endpoint
app.get('/', (c) => c.text('SeeKids API is running! 🚀'));

// --- Protected Routes ---
// On applique le middleware d'authentification à toutes les routes ci-dessous
app.use('/api/auth/me/*', authMiddleware);
app.use('/api/schools/*', authMiddleware);

// --- Public Routes ---
app.route('/api/auth', auth);

app.route('/api/schools', schools);
app.route('/api/schools/:schoolId/notes', notes);
app.route('/api/schools/:schoolId/evaluations', evaluations);
app.route('/api/schools/:schoolId/cours', cours);
app.route('/api/schools/:schoolId/emargements', emargements);
app.route('/api/schools/:schoolId/messages', messages);
app.route('/api/schools/:schoolId/notifications', notifications);
app.route('/api/schools/:schoolId/cantine', cantine);

export default app;
