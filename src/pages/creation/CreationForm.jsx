
import { useEffect, useRef, useState } from 'react'
import {
  Globe,
  Lock,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react'

const CREATION_TYPES = [
  { value: 'project', label: 'Project' },
  { value: 'idea', label: 'Idea' },
  { value: 'resource', label: 'Resource' },
  { value: 'article', label: 'Article' },
]

const SUGGESTED_TOPICS = [
  'AI',
  'Artificial Intelligence',
  'AI Agents',
  'React',
  'JavaScript',
  'Web Development',
  'Frontend',
  'UI Design',
  'UX Design',
  'Design Systems',
  'Game Development',
  'Game Design',
  'World Building',
  'Storytelling',
  'Building',
  'Projects',
  'Entrepreneurship',
  'Product Development',
  'Learning',
  'Education',
  'Knowledge Sharing',
  'Collaboration',
]

export default function CreationForm({
  mode = 'create',
  creation,
  initialWorldId,
  onSuccess,
  submitLabel,
}) {
  const isCreate = mode === 'create'

  const [availableWorlds, setAvailableWorlds] = useState([])
  const [worldsLoading, setWorldsLoading] = useState(true)
  const [worldsError, setWorldsError] = useState('')

  const publicWorlds = availableWorlds.filter(
    (world) => world.visibility === 'public'
  )

  const defaultWorldId =
    initialWorldId &&
    publicWorlds.some(
      (world) => world.id === initialWorldId
    )
      ? initialWorldId
      : publicWorlds[0]?.id || ''

  const [title, setTitle] = useState(
    creation?.title || ''
  )

  const [excerpt, setExcerpt] = useState(
  creation?.excerpt ||
    creation?.description ||
    ''
)

const [content, setContent] = useState(
  creation?.content ||
    creation?.description ||
    creation?.excerpt ||
    ''
)

  const [type, setType] = useState(
    creation?.type || 'project'
  )

  const [visibility, setVisibility] = useState(
    creation?.visibility || 'public'
  )

  const [coverImage, setCoverImage] = useState(
    creation?.cover_image || ''
  )

  const [worldId, setWorldId] = useState(
    creation?.world_id || initialWorldId || ''
  )

  const [topics, setTopics] = useState(
    Array.isArray(creation?.topics)
      ? creation.topics
      : []
  )

  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)

  const [aiLoading, setAiLoading] = useState(false)
  const [aiError, setAiError] = useState('')

  const [aiAction, setAiAction] =
  useState('improve-writing')

  const [aiSuggestions, setAiSuggestions] =
  useState(null)

  const [error, setError] = useState('')

  const fileInputRef = useRef(null)

  useEffect(() => {
    let mounted = true

    async function loadWorlds() {
      try {
        setWorldsLoading(true)
        setWorldsError('')

        const response = await fetch(
          'http://localhost:3001/api/worlds',
          {
            credentials: 'include',
          }
        )

        const result = await response.json()

        if (!response.ok) {
          throw new Error(
            result.error || 'Failed to load Worlds.'
          )
        }

        if (!mounted) return

        setAvailableWorlds(result.worlds || [])
      } catch (err) {
        console.error(
          'Failed to load Creation Worlds:',
          err
        )

        if (!mounted) return

        setWorldsError(
          err?.message ||
            'Failed to load Worlds.'
        )
      } finally {
        if (mounted) {
          setWorldsLoading(false)
        }
      }
    }

    loadWorlds()

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!worldId && publicWorlds.length > 0) {
      setWorldId(defaultWorldId)
    }
  }, [worldId, defaultWorldId, publicWorlds.length])

  const handleImageUpload = (file) => {
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.')
      return
    }

    setError('')
    setUploading(true)

    const reader = new FileReader()

    reader.onloadend = () => {
      setCoverImage(reader.result)
      setUploading(false)
    }

    reader.onerror = () => {
      setError(
        'Failed to load image. Please try again.'
      )
      setUploading(false)
    }

    reader.readAsDataURL(file)
  }

  const toggleTopic = (topic) => {
    setTopics((currentTopics) => {
      const alreadySelected =
        currentTopics.some(
          (item) =>
            item.toLowerCase() ===
            topic.toLowerCase()
        )

      if (alreadySelected) {
        return currentTopics.filter(
          (item) =>
            item.toLowerCase() !==
            topic.toLowerCase()
        )
      }

      return [...currentTopics, topic]
    })
  }

  const handleAIAssist = async () => {
    setAiError('')
    setAiSuggestions(null)

    const trimmedTitle = title.trim()
    const trimmedContent = content.trim()

    if (!trimmedTitle && !trimmedContent) {
      setAiError(
        'Add a title or description before asking AI to assist.'
      )
      return
    }

    const selectedWorld = publicWorlds.find(
      (world) => world.id === worldId
    )

    setAiLoading(true)

    try {
      const response = await fetch(
        'http://localhost:3001/api/ai/assist-creation',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({
            action: aiAction,
            title: trimmedTitle,
            description: trimmedContent,
            world: selectedWorld || null,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data?.error ||
            'REALM AI could not assist with this Creation.'
        )
      }

            if (aiAction === 'improve-writing') {
        if (
          typeof data?.suggestedTitle !== 'string' ||
          typeof data?.suggestedExcerpt !== 'string' ||
          data.suggestedExcerpt.trim().length < 1 ||
          data.suggestedExcerpt.trim().length > 500 ||
          typeof data?.suggestedDescription !== 'string'
        ) {
          throw new Error(
            'REALM AI returned an invalid writing response.'
          )
        }
      } else if (aiAction === 'develop-idea') {
        if (
          typeof data?.developedIdea !== 'string' ||
          !data.developedIdea.trim() ||
          typeof data?.purpose !== 'string' ||
          !data.purpose.trim() ||
          !Array.isArray(data?.keyConcepts) ||
          data.keyConcepts.length === 0 ||
          !data.keyConcepts.every(
            (concept) =>
              typeof concept === 'string' && concept.trim()
          ) ||
          !Array.isArray(data?.possibleDirections) ||
          data.possibleDirections.length === 0 ||
          !data.possibleDirections.every(
            (direction) =>
              typeof direction === 'string' && direction.trim()
          )
        ) {
          throw new Error(
            'REALM AI returned an invalid idea development response.'
          )
        }
      } else if (aiAction === 'create-outline') {
        if (
          !Array.isArray(data?.outline) ||
          data.outline.length === 0 ||
          !data.outline.every(
            (section) =>
              section &&
              typeof section.heading === 'string' &&
              section.heading.trim() &&
              Array.isArray(section.keyPoints) &&
              section.keyPoints.length > 0 &&
              section.keyPoints.every(
                (point) =>
                  typeof point === 'string' && point.trim()
              )
          )
        ) {
          throw new Error(
            'REALM AI returned an invalid outline response.'
          )
        }
      }

      setAiSuggestions(data)
    } catch (err) {
      console.error(
        'Creation AI Assist error:',
        err
      )

      setAiError(
        err?.message ||
          'REALM AI could not assist with this Creation. Please try again.'
      )
    } finally {
      setAiLoading(false)
    }
  }

  const handleApplyAISuggestions = () => {
    if (!aiSuggestions) return

    if (aiSuggestions.suggestedTitle) {
      setTitle(aiSuggestions.suggestedTitle)
    }

    if (
      typeof aiSuggestions.suggestedExcerpt === 'string'
    ) {
      setExcerpt(aiSuggestions.suggestedExcerpt)
    }

    if (aiSuggestions.suggestedDescription) {
      setContent(aiSuggestions.suggestedDescription)
    }

    setAiSuggestions(null)
    setAiError('')
  }

  const handleKeepMyText = () => {
    setAiSuggestions(null)
    setAiError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    setError('')

    const trimmedTitle = title.trim()
    const trimmedExcerpt = excerpt.trim()
    const trimmedContent = content.trim()

    if (
      trimmedTitle.length < 1 ||
      trimmedTitle.length > 100
    ) {
      setError(
        'Title must be between 1 and 100 characters.'
      )
      return
    }

    if (isCreate && worldsLoading) {
      setError(
        'Please wait for Worlds to finish loading.'
      )
      return
    }

    if (isCreate && !worldId) {
      setError(
        'Please choose a World to publish in.'
      )
      return
    }

    const selectedWorld = publicWorlds.find(
      (world) => world.id === worldId
    )

    if (isCreate && !selectedWorld) {
      setError(
        'The selected World could not be found.'
      )
      return
    }

    setLoading(true)

    try {
      if (isCreate) {
        const response = await fetch(
          'http://localhost:3001/api/creations',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            credentials: 'include',
            body: JSON.stringify({
              world_id: selectedWorld.id,
              title: trimmedTitle,
              excerpt: trimmedExcerpt,
              content: trimmedContent,
              topics,
              visibility,
            }),
          }
        )

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data?.error ||
              'Failed to publish Creation.'
          )
        }

        const createdCreation =
          data?.creation

        if (!createdCreation) {
          throw new Error(
            'The server did not return the created Creation.'
          )
        }

        onSuccess?.(createdCreation)
        return
      }

      /*
       * Edit mode still uses the existing local
       * persistence for now.
       *
       * We will migrate Edit Creation separately
       * to PUT /api/creations/:id.
       */
     const response = await fetch(
  `http://localhost:3001/api/creations/${creation.id}`,
  {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({
      title: trimmedTitle,
      excerpt: trimmedExcerpt,
      content: trimmedContent,
      topics,
      visibility,
    }),
  }
)

const data = await response.json()

if (!response.ok) {
  throw new Error(
    data?.error ||
      'Failed to update Creation.'
  )
}

const updatedCreation =
  data?.creation

if (!updatedCreation) {
  throw new Error(
    'The server did not return the updated Creation.'
  )
}

onSuccess?.(updatedCreation)
    } catch (err) {
      console.error(
        'Failed to publish Creation:',
        err
      )

      setError(
        err?.message ||
          'Something went wrong. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const noWorlds =
    isCreate &&
    !worldsLoading &&
    publicWorlds.length === 0

  return (
    <form
      className="creation-form"
      onSubmit={handleSubmit}
    >
      {error && (
        <div className="creation-form-error">
          {error}
        </div>
      )}

      {worldsError && (
        <div className="creation-form-error">
          {worldsError}
        </div>
      )}

      {noWorlds && (
        <div className="creation-form-no-worlds">
          <strong>No Worlds available</strong>

          <p>
            No public Worlds are available yet.
            Create a World first, then publish a
            Creation inside it.
          </p>
        </div>
      )}

      {/* Cover image */}
      <div className="creation-form-field">
        <label className="creation-form-label">
          Cover image
        </label>

        <div className="creation-cover-preview">
          {coverImage ? (
            <img
              src={coverImage}
              alt="Creation cover preview"
              className="creation-cover-image"
            />
          ) : (
            <div className="creation-cover-placeholder" />
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="creation-hidden-input"
          onChange={(event) => {
            handleImageUpload(
              event.target.files?.[0]
            )
          }}
        />

        <button
          type="button"
          className="creation-upload-button"
          onClick={() =>
            fileInputRef.current?.click()
          }
          disabled={uploading}
        >
          <span>
            {uploading ? (
              <>
                <Loader2
                  size={16}
                  className="creation-spin"
                />
                Uploading…
              </>
            ) : (
              <>
                <Upload size={16} />
                {coverImage
                  ? 'Change image'
                  : 'Upload cover'}
              </>
            )}
          </span>
        </button>
      </div>

      {/* Title */}
      <div className="creation-form-field">
        <label
          className="creation-form-label"
          htmlFor="creation-title"
        >
          Title
        </label>

        <input
          id="creation-title"
          className="creation-form-input"
          value={title}
          onChange={(event) =>
            setTitle(event.target.value)
          }
          maxLength={100}
          placeholder="Name your Creation"
          required
        />

        <p className="creation-character-count">
          {title.length}/100
        </p>
      </div>

      {/* World */}
      {isCreate && (
        <div className="creation-form-field">
          <label
            className="creation-form-label"
            htmlFor="creation-world"
          >
            World
          </label>

          <select
            id="creation-world"
            className="creation-form-select"
            value={worldId}
            onChange={(event) =>
              setWorldId(event.target.value)
            }
            disabled={
              worldsLoading ||
              noWorlds
            }
          >
            {worldsLoading ? (
              <option value="">
                Loading Worlds…
              </option>
            ) : noWorlds ? (
              <option value="">
                No Worlds available
              </option>
            ) : (
              publicWorlds.map((world) => (
                <option
                  key={world.id}
                  value={world.id}
                >
                  {world.name}
                </option>
              ))
            )}
          </select>

          <p className="creation-form-help">
            Choose the public World where this
            Creation will live. Private World access
            will be enforced when REALM accounts and
            membership are introduced.
          </p>
        </div>
      )}


  {/* Excerpt */}
      <div className="creation-form-field">
        <label
          className="creation-form-label"
          htmlFor="creation-excerpt"
        >
          Excerpt
        </label>

        <textarea
          id="creation-excerpt"
          className="creation-form-textarea"
          value={excerpt}
          onChange={(event) =>
            setExcerpt(event.target.value)
          }
          maxLength={500}
          rows={3}
          placeholder="Write a short summary of your Creation"
        />

        <p className="creation-character-count">
          {excerpt.length}/500
        </p>

        <p className="creation-form-help">
          This short preview appears on Creation cards.
        </p>
      </div>

      {/* Full Content */}
      <div className="creation-form-field">
        <label
          className="creation-form-label"
          htmlFor="creation-content"
        >
          Full Content
        </label>

        <textarea
          id="creation-content"
          className="creation-form-textarea"
          value={content}
          onChange={(event) =>
            setContent(event.target.value)
          }
          rows={10}
          placeholder="Write the full content of your Creation"
        />

        <p className="creation-character-count">
          {content.length} characters
        </p>

        <p className="creation-form-help">
          Add your complete idea, article, project details or outline here.
        </p>
      </div>

      {/* Topics */}
      <div className="creation-form-field">
        <span className="creation-form-label">
          Topics
        </span>

        <p className="creation-form-help">
          Add topics that help people discover your
          Creation.
        </p>

        <div className="creation-topic-grid">
          {SUGGESTED_TOPICS.map(
            (suggestedTopic) => {
              const selected =
                topics.some(
                  (item) =>
                    item.toLowerCase() ===
                    suggestedTopic.toLowerCase()
                )

              return (
                <button
                  key={suggestedTopic}
                  type="button"
                  className={
                    selected
                      ? 'creation-topic-option active'
                      : 'creation-topic-option'
                  }
                  onClick={() =>
                    toggleTopic(
                      suggestedTopic
                    )
                  }
                >
                  {suggestedTopic}
                </button>
              )
            }
          )}
        </div>

        {topics.length > 0 && (
          <p className="creation-form-help">
            {topics.length} topic
            {topics.length === 1
              ? ''
              : 's'} selected.
          </p>
        )}
      </div>

{/* AI assistance */}
      <div className="creation-ai-card">
        <div>
          <span className="creation-ai-label">
            AI ASSIST
          </span>

          <p>
            Choose how REALM AI can help you develop your Creation.
          </p>
        </div>

        <div className="creation-ai-options">
          <label htmlFor="creation-ai-action">
            Assistance type
          </label>

          <select
            id="creation-ai-action"
            value={aiAction}
            onChange={(event) => {
              setAiAction(event.target.value)
              setAiSuggestions(null)
              setAiError('')
            }}
            disabled={aiLoading || loading}
          >
            <option value="improve-writing">
              Improve writing
            </option>

            <option value="develop-idea">
              Develop my idea
            </option>

            <option value="create-outline">
              Create an outline
            </option>
          </select>
        </div>

        <button
          type="button"
          className="creation-ai-button"
          onClick={handleAIAssist}
          disabled={aiLoading || loading}
        >
          {aiLoading ? (
            <>
              <Loader2
                size={16}
                className="creation-spin"
              />
              Thinking…
            </>
          ) : (
            <>
              <Sparkles size={16} />
              Assist with AI
            </>
          )}
        </button>
      </div>

      {aiError && (
        <div className="creation-form-error">
          {aiError}
        </div>
      )}

      {aiSuggestions && (
        <div className="creation-ai-suggestions">
          <div className="creation-ai-suggestions-header">
            <div>
              <span className="creation-ai-label">
                REALM AI SUGGESTION
              </span>

              <h3>
                {aiAction === 'improve-writing'
                  ? 'Writing improvements'
                  : aiAction === 'develop-idea'
                  ? 'Developed idea'
                  : 'Creation outline'}
              </h3>
            </div>
          </div>

          {aiAction === 'improve-writing' && (
            <>
                           <div className="creation-ai-suggestion-field">
                <span>Suggested title</span>

                <p>
                  {aiSuggestions.suggestedTitle ||
                    'No title suggestion provided.'}
                </p>
              </div>

              <div className="creation-ai-suggestion-field">
                <span>Suggested excerpt</span>

                <p>
                  {aiSuggestions.suggestedExcerpt ||
                    'No excerpt suggestion provided.'}
                </p>
              </div>

              <div className="creation-ai-suggestion-field">
                <span>Suggested full content</span>

                <p>
                  {aiSuggestions.suggestedDescription ||
                    'No full content suggestion provided.'}
                </p>
              </div>

              <div className="creation-ai-suggestion-actions">
                <button
                  type="button"
                  className="creation-ai-apply-button"
                  onClick={handleApplyAISuggestions}
                >
                  Apply suggestions
                </button>

                <button
                  type="button"
                  className="creation-ai-keep-button"
                  onClick={handleKeepMyText}
                >
                  Keep my text
                </button>
              </div>
            </>
          )}

          {aiAction === 'develop-idea' && (
            <>
              <div className="creation-ai-suggestion-field">
                <span>Developed concept</span>
                <p>{aiSuggestions.developedIdea}</p>
              </div>

              <div className="creation-ai-suggestion-field">
                <span>Purpose</span>
                <p>{aiSuggestions.purpose}</p>
              </div>

              <div className="creation-ai-suggestion-field">
                <span>Key concepts</span>
                <ul>
                  {aiSuggestions.keyConcepts.map(
                    (concept, index) => (
                      <li key={index}>{concept}</li>
                    )
                  )}
                </ul>
              </div>

              <div className="creation-ai-suggestion-field">
                <span>Possible directions</span>
                <ul>
                  {aiSuggestions.possibleDirections.map(
                    (direction, index) => (
                      <li key={index}>{direction}</li>
                    )
                  )}
                </ul>
              </div>

              <div className="creation-ai-suggestion-actions">
                <button
                  type="button"
                  className="creation-ai-apply-button"

onClick={() => {
  const developedContent = [
  '## DEVELOPED CONCEPT',
  '',
  aiSuggestions.developedIdea,
  '',
  '## PURPOSE',
  '',
  aiSuggestions.purpose,
  '',
  '## KEY CONCEPTS',
  '',
  ...aiSuggestions.keyConcepts.map(
    (concept) => `- ${concept}`
  ),
  '',
  '## POSSIBLE DIRECTIONS',
  '',
  ...aiSuggestions.possibleDirections.map(
    (direction) => `- ${direction}`
  ),
].join('\n')

  setContent(developedContent)
  setAiSuggestions(null)
  setAiError('')
}}

                >
                  Use developed idea
                </button>

                <button
                  type="button"
                  className="creation-ai-keep-button"
                  onClick={handleKeepMyText}
                >
                  Keep my text
                </button>
              </div>
            </>
          )}

          {aiAction === 'create-outline' && (
            <>
              {aiSuggestions.outline.map(
                (section, index) => (
                  <div
                    className="creation-ai-suggestion-field"
                    key={index}
                  >
                    <span>
                      {index + 1}. {section.heading}
                    </span>

                    <ul>
                      {section.keyPoints.map(
                        (point, pointIndex) => (
                          <li key={pointIndex}>{point}</li>
                        )
                      )}
                    </ul>
                  </div>
                )
              )}

              <div className="creation-ai-suggestion-actions">
                <button
                  type="button"
                  className="creation-ai-apply-button"
                  onClick={() => {
                    const formattedOutline =
                      aiSuggestions.outline
                        .map(
                          (section) =>
                            `## ${section.heading}\n\n${section.keyPoints
                              .map((point) => `- ${point}`)
                              .join('\n')}`
                      )
                      .join('\n\n')

                    setContent(formattedOutline)
                    setAiSuggestions(null)
                    setAiError('')
                  }}
                >
                  Use this outline
                </button>

                <button
                  type="button"
                  className="creation-ai-keep-button"
                  onClick={handleKeepMyText}
                >
                  Keep my text
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Type */}
      <div className="creation-form-field">
        <label
          className="creation-form-label"
          htmlFor="creation-type"
        >
          Type
        </label>

        <select
          id="creation-type"
          className="creation-form-select"
          value={type}
          onChange={(event) =>
            setType(event.target.value)
          }
        >
          {CREATION_TYPES.map(
            (creationType) => (
              <option
                key={creationType.value}
                value={creationType.value}
              >
                {creationType.label}
              </option>
            )
          )}
        </select>
      </div>

      {/* Visibility */}
      <div className="creation-form-field">
        <span className="creation-form-label">
          Visibility
        </span>

        <div className="creation-visibility-grid">
          <VisibilityOption
            active={visibility === 'public'}
            onClick={() =>
              setVisibility('public')
            }
            icon={Globe}
            title="Public"
            description="Discoverable in public Worlds"
          />

          <VisibilityOption
            active={visibility === 'private'}
            onClick={() =>
              setVisibility('private')
            }
            icon={Lock}
            title="Private"
            description="Restricted to authorized users"
          />
        </div>
      </div>

      {/* Submit */}
      <div className="creation-form-actions">
        <button
          type="submit"
          className="creation-submit-button"
          disabled={
            loading ||
            uploading ||
            noWorlds ||
            worldsLoading
          }
        >
          {loading ? (
            <>
              <Loader2
                size={17}
                className="creation-spin"
              />

              {isCreate
                ? 'Publishing…'
                : 'Saving…'}
            </>
          ) : (
            submitLabel ||
            (isCreate
              ? 'Publish Creation'
              : 'Save changes')
          )}
        </button>
      </div>
    </form>
  )
}

function VisibilityOption({
  active,
  onClick,
  icon: Icon,
  title,
  description,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`creation-visibility-option ${
        active ? 'active' : ''
      }`}
    >
      <span className="creation-visibility-title">
        <Icon size={16} />
        {title}
      </span>

      <span className="creation-visibility-description">
        {description}
      </span>
    </button>
  )
}
