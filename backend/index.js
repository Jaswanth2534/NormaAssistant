import express from 'express'
import dotenv from 'dotenv'
import cors from 'cors'
import syncRouter from './routes/sync.js'
import usersRouter from './routes/users.js'
import contactRouter from './routes/contacts.js'
import providerRouter from './routes/providerRoutes.js'
import interactionsRouter from './routes/interactions.js'
import remindersRouter from './routes/reminders.js'
import chatbotRouter from './routes/chatbot.js'
import sql from './db.js'

dotenv.config()

const app = express()
app.use(cors())
app.use(express.json())

// Routes
app.use('/api/sync', syncRouter)
app.use('/api/users', usersRouter)
app.use('/api/contacts', contactRouter)
app.use('/api/provider', providerRouter)
app.use('/api/interactions', interactionsRouter)
app.use('/api/reminders', remindersRouter)
app.use('/api/chatbot', chatbotRouter)

const PORT = process.env.PORT || 5000

// Quick health check and DB connection test route
app.get('/api/health', async (req, res) => {
  try {
    // Run a simple query to verify the DB connection
    const result = await sql`SELECT version()`
    res.json({
      status: 'success',
      message: 'Server is running and Database is connected!',
      dbVersion: result[0].version
    })
  } catch (error) {
    console.error('Database connection error:', error)
    res.status(500).json({
      status: 'error',
      message: 'Database connection failed',
      error: error.message
    })
  }
})

app.listen(PORT, () => {
  console.log(`Server is successfully running on port ${PORT}`)
})

// Global Error Handlers to prevent silent crashes
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception thrown:', err);
});
