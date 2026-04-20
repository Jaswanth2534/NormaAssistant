import express from 'express';
import interactionsRouter from './routes/interactions.js';

const app = express();
app.use(express.json());
app.use('/api/interactions', interactionsRouter);

import fetch from 'node-fetch';

const server = app.listen(5001, async () => {
    try {
        const res = await fetch('http://localhost:5001/api/interactions/recent/a8772987-8aa6-4d09-8f60-27af63b598ff');
        const data = await res.json();
        console.log("Direct API output:", data);
    } catch(e) {
        console.error(e);
    }
    process.exit();
});
