import sql from '../db.js';

class ChatSearchRepository {
  async findMissingEmbeddingsByUserId(userId, limit = 40) {
    return await sql`
      SELECT id, subject, content, ai_metadata
      FROM interactions
      WHERE user_id = ${userId}
        AND embedding IS NULL
      ORDER BY date DESC
      LIMIT ${limit}
    `;
  }

  async updateEmbedding(interactionId, embeddingVector) {
    const vectorLiteral = `[${embeddingVector.join(',')}]`;
    const [row] = await sql`
      UPDATE interactions
      SET embedding = ${vectorLiteral}::vector
      WHERE id = ${interactionId}
      RETURNING id
    `;
    return row;
  }

  async searchByVector({ userId, queryVector, limit = 8, filters = {} }) {
    const vectorLiteral = `[${queryVector.join(',')}]`;

    let whereClause = sql`WHERE i.user_id = ${userId} AND i.embedding IS NOT NULL`;

    if (filters.interactionType) {
      whereClause = sql`${whereClause} AND i.type = ${filters.interactionType.toLowerCase()}`;
    }

    if (filters.dateFrom) {
      whereClause = sql`${whereClause} AND i.date >= ${filters.dateFrom}`;
    }

    if (filters.dateTo) {
      whereClause = sql`${whereClause} AND i.date <= ${filters.dateTo}`;
    }

    if (Array.isArray(filters.tags) && filters.tags.length > 0) {
      for (const tag of filters.tags) {
        if (!tag) continue;
        whereClause = sql`${whereClause} AND i.tags @> ARRAY[${tag}]::text[]`;
      }
    }

    if (filters.contactName) {
      whereClause = sql`${whereClause} AND c.name ILIKE ${`%${filters.contactName}%`}`;
    }

    return await sql`
      SELECT
        i.id,
        i.user_id,
        i.contact_id,
        c.name AS contact_name,
        c.email AS contact_email,
        i.type,
        i.subject,
        i.content,
        i.date,
        i.tags,
        i.ai_metadata,
        (1 - (i.embedding <=> ${vectorLiteral}::vector))::float AS similarity
      FROM interactions i
      JOIN contacts c ON c.id = i.contact_id
      ${whereClause}
      ORDER BY i.embedding <=> ${vectorLiteral}::vector ASC, i.date DESC
      LIMIT ${limit}
    `;
  }

  async searchByKeyword({ userId, query, limit = 8, filters = {} }) {
    let whereClause = sql`WHERE i.user_id = ${userId} AND (i.content ILIKE ${`%${query}%`} OR i.subject ILIKE ${`%${query}%`})`;

    if (filters.interactionType) {
      whereClause = sql`${whereClause} AND i.type = ${filters.interactionType.toLowerCase()}`;
    }

    if (filters.dateFrom) {
      whereClause = sql`${whereClause} AND i.date >= ${filters.dateFrom}`;
    }

    if (filters.dateTo) {
      whereClause = sql`${whereClause} AND i.date <= ${filters.dateTo}`;
    }

    if (Array.isArray(filters.tags) && filters.tags.length > 0) {
      for (const tag of filters.tags) {
        if (!tag) continue;
        whereClause = sql`${whereClause} AND i.tags @> ARRAY[${tag}]::text[]`;
      }
    }

    if (filters.contactName) {
      whereClause = sql`${whereClause} AND c.name ILIKE ${`%${filters.contactName}%`}`;
    }

    return await sql`
      SELECT
        i.id,
        i.user_id,
        i.contact_id,
        c.name AS contact_name,
        c.email AS contact_email,
        i.type,
        i.subject,
        i.content,
        i.date,
        i.tags,
        i.ai_metadata,
        NULL::float AS similarity
      FROM interactions i
      JOIN contacts c ON c.id = i.contact_id
      ${whereClause}
      ORDER BY i.date DESC
      LIMIT ${limit}
    `;
  }
}

export default new ChatSearchRepository();
