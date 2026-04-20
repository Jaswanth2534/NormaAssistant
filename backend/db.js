import postgres from 'postgres'
import dotenv from 'dotenv'

dotenv.config()

const connectionString = process.env.DATABASE_URL
const sql = postgres(connectionString, {
  connect_timeout: 10, // 10 seconds
  idle_timeout: 20,    // 20 seconds
  max: 10              // Max pool size
})

export default sql
