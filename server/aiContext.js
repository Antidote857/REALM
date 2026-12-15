import db from './database.js'
import { discoverCreations, discoverWorlds } from '../src/utils/discovery.js'

const GLOBAL_WORLD_LIMIT = 100
const GLOBAL_CREATION_LIMIT = 200
const DISCOVERY_WORLD_LIMIT = 200
const DISCOVERY_CREATION_LIMIT = 500
const DISCOVERY_RESULT_LIMIT = 100
const WORLD_CREATION_LIMIT = 30
const RELATED_CREATION_LIMIT = 10

export class InvalidAIContextError extends Error {
  constructor(message) {
    super(message)
    this.name = 'InvalidAIContextError'
  }
}

export function parseContextKey(contextKey = 'global') {
  if (
    typeof contextKey !== 'string' ||
    contextKey.length > 500
  ) {
    throw new InvalidAIContextError('Invalid AI context key.')
  }

  if (contextKey === 'global') {
    return { type: 'global' }
  }

  const params = new URLSearchParams(contextKey)
  const entries = [...params.entries()]
  const allowedKeys = new Set(['context', 'slug', 'id'])

  if (
    entries.some(([key]) => !allowedKeys.has(key)) ||
    new Set(entries.map(([key]) => key)).size !== entries.length
  ) {
    throw new InvalidAIContextError('Invalid AI context parameters.')
  }

  const context = params.has('context')
    ? params.get('context')
    : 'global'

  if (
    !['global', 'world', 'creation', 'discovery'].includes(context)
  ) {
    throw new InvalidAIContextError('Unsupported AI context.')
  }

  if (context === 'world') {
    const slug = params.get('slug')

    if (
      !slug ||
      slug.length > 150 ||
      params.has('id')
    ) {
      throw new InvalidAIContextError('Invalid World context.')
    }

    return { type: context, slug }
  }

  if (context === 'creation') {
    const id = params.get('id')

    if (
      !id ||
      id.length > 150 ||
      params.has('slug')
    ) {
      throw new InvalidAIContextError('Invalid Creation context.')
    }

    return { type: context, id }
  }

  if (params.has('slug') || params.has('id')) {
    throw new InvalidAIContextError('Invalid AI context parameters.')
  }

  return { type: context }
}
function getPublicWorlds(limit = null) {
  const params = []

  if (limit !== null) {
    params.push(limit)
  }

  return db.prepare(`
    SELECT
      worlds.id,
      worlds.owner_id,
      worlds.slug,
      worlds.name,
      worlds.description,
      worlds.category,
      worlds.visibility,
      worlds.featured,
      worlds.created_at,
      worlds.updated_at,

      (
        SELECT COUNT(*)
        FROM world_members
        WHERE world_members.world_id = worlds.id
      ) AS members,

      (
        SELECT COUNT(*)
        FROM creations
        WHERE creations.world_id = worlds.id
          AND creations.visibility = 'public'
      ) AS creations

    FROM worlds
    WHERE worlds.visibility = 'public'
    ORDER BY worlds.created_at DESC
    ${limit !== null ? 'LIMIT ?' : ''}
  `).all(...params).map((world) => ({
    ...world,
    featured: Boolean(world.featured),
  }))
}

function getPublicCreations(options = {}) {
  const {
    worldId = null,
    creationId = null,
    limit = null,
    includeContent = false,
  } = options

  if (
    limit !== null &&
    (!Number.isInteger(limit) || limit < 1)
  ) {
    throw new Error('Invalid AI Creation retrieval limit.')
  }

  let whereClause = `
    creations.visibility = 'public'
    AND worlds.visibility = 'public'
  `

  const params = []

  if (worldId) {
    whereClause += ' AND creations.world_id = ?'
    params.push(worldId)
  }

  if (creationId) {
    whereClause += ' AND creations.id != ?'
    params.push(creationId)
  }

  if (limit !== null) {
    params.push(limit)
  }

  const rows = db.prepare(`
    SELECT
      creations.id,
      creations.world_id,
      worlds.slug AS world_slug,
      creations.creator_id,
      users.display_name AS creator_display_name,
      users.username AS creator_username,
      creations.slug,
      creations.title,
      creations.excerpt,
      ${includeContent ? 'creations.content' : 'NULL AS content'},
      creations.likes,
      creations.comments,
      creations.visibility,
      creations.featured,
      creations.created_at,
      creations.updated_at

    FROM creations

    JOIN worlds
      ON worlds.id = creations.world_id

    LEFT JOIN users
      ON users.id = creations.creator_id

    WHERE ${whereClause}

    ORDER BY creations.created_at DESC
    ${limit !== null ? 'LIMIT ?' : ''}
  `).all(...params)

  if (rows.length === 0) {
    return []
  }

  const creationIds = rows.map((creation) => creation.id)
  const placeholders = creationIds.map(() => '?').join(', ')

  const topics = db.prepare(`
    SELECT creation_id, topic
    FROM creation_topics
    WHERE creation_id IN (${placeholders})
    ORDER BY topic ASC
  `).all(...creationIds)

  const topicsByCreation = new Map()

  for (const item of topics) {
    if (!topicsByCreation.has(item.creation_id)) {
      topicsByCreation.set(item.creation_id, [])
    }

    topicsByCreation.get(item.creation_id).push(item.topic)
  }

  return rows.map((creation) => ({
    id: creation.id,
    slug: creation.slug,
    worldSlug: creation.world_slug,
    worldId: creation.world_id,
    title: creation.title,
    excerpt: creation.excerpt,
    content: creation.content,
    topics: topicsByCreation.get(creation.id) || [],
    creator: creation.creator_id
      ? {
          id: creation.creator_id,
          name: creation.creator_display_name,
          username: creation.creator_username,
        }
      : {
          name: 'REALM',
          username: creation.creator_username || 'realm',
        },
    likes: creation.likes,
    comments: creation.comments,
    createdAt: creation.created_at,
    updatedAt: creation.updated_at,
    visibility: creation.visibility,
    featured: Boolean(creation.featured),
  }))
}

function getPublicWorldBySlug(slug) {
  const world = db.prepare(`
    SELECT
      worlds.id,
      worlds.owner_id,
      worlds.slug,
      worlds.name,
      worlds.description,
      worlds.category,
      worlds.visibility,
      worlds.featured,
      worlds.created_at,
      worlds.updated_at,

      (
        SELECT COUNT(*)
        FROM world_members
        WHERE world_members.world_id = worlds.id
      ) AS members,

      (
        SELECT COUNT(*)
        FROM creations
        WHERE creations.world_id = worlds.id
          AND creations.visibility = 'public'
      ) AS creations

    FROM worlds
    WHERE worlds.slug = ?
      AND worlds.visibility = 'public'
  `).get(slug)

  if (!world) {
    return null
  }

  return {
    ...world,
    featured: Boolean(world.featured),
  }
}

function getPublicCreationById(id) {
  const creation = db.prepare(`
    SELECT
      creations.id,
      creations.world_id,
      worlds.slug AS world_slug,
      creations.creator_id,
      users.display_name AS creator_display_name,
      users.username AS creator_username,
      creations.slug,
      creations.title,
      creations.excerpt,
      ${includeContent ? 'creations.content' : 'NULL AS content'},
      creations.likes,
      creations.comments,
      creations.visibility,
      creations.featured,
      creations.created_at,
      creations.updated_at

    FROM creations

    JOIN worlds
      ON worlds.id = creations.world_id

    LEFT JOIN users
      ON users.id = creations.creator_id

    WHERE creations.id = ?
      AND creations.visibility = 'public'
      AND worlds.visibility = 'public'
  `).get(id)

  if (!creation) {
    return null
  }

  const topics = db.prepare(`
    SELECT topic
    FROM creation_topics
    WHERE creation_id = ?
    ORDER BY topic ASC
  `).all(id).map((item) => item.topic)

  return {
    id: creation.id,
    slug: creation.slug,
    worldSlug: creation.world_slug,
    worldId: creation.world_id,
    title: creation.title,
    excerpt: creation.excerpt,
    content: creation.content,
    topics,
    creator: creation.creator_id
      ? {
          id: creation.creator_id,
          name: creation.creator_display_name,
          username: creation.creator_username,
        }
      : {
          name: 'REALM',
          username: creation.creator_username || 'realm',
        },
    likes: creation.likes,
    comments: creation.comments,
    createdAt: creation.created_at,
    updatedAt: creation.updated_at,
    visibility: creation.visibility,
    featured: Boolean(creation.featured),
  }
}

export function loadAIContext(contextKey, currentUser) {
  const context = parseContextKey(contextKey)

  if (context.type === 'global') {
    return {
      type: 'global',
      worlds: getPublicWorlds(GLOBAL_WORLD_LIMIT),
      creations: getPublicCreations({
        limit: GLOBAL_CREATION_LIMIT,
      }),
      currentUser,
    }
  }

  if (context.type === 'world') {
    const world = getPublicWorldBySlug(context.slug)

    if (!world) {
      return null
    }

    const userRelationship =
      world.owner_id === currentUser?.id
        ? 'owner'
        : currentUser?.id
          ? (
              db.prepare(`
                SELECT role
                FROM world_members
                WHERE world_id = ?
                  AND user_id = ?
              `).get(world.id, currentUser.id)?.role || 'none'
            )
          : 'none'

    return {
      type: 'world',
      world,
      creations: getPublicCreations({
        worldId: world.id,
        limit: WORLD_CREATION_LIMIT,
        includeContent: true,
      }),
      currentUser,
      userRelationship,
    }
  }

  if (context.type === 'creation') {
    const creation = getPublicCreationById(context.id)

    if (!creation) {
      return null
    }

    const world = getPublicWorldBySlug(creation.worldSlug)

    if (!world) {
      return null
    }

    return {
      type: 'creation',
      creation,
      world,
      relatedCreations: getPublicCreations({
        worldId: world.id,
        creationId: creation.id,
        limit: RELATED_CREATION_LIMIT,
      }),
      currentUser,
    }
  }

  if (context.type === 'discovery') {
    const publicCreations = getPublicCreations({
      limit: DISCOVERY_CREATION_LIMIT,
    })

    const rankedCreations = discoverCreations(publicCreations)
    const rankedWorlds = discoverWorlds(
      getPublicWorlds(DISCOVERY_WORLD_LIMIT),
      publicCreations
    )

    return {
      type: 'discovery',
      worlds: rankedWorlds.slice(0, DISCOVERY_RESULT_LIMIT),
      creations: rankedCreations.slice(0, DISCOVERY_RESULT_LIMIT),
      currentUser,
    }
  }

  return null
}
