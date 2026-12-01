import { useState, useRef } from 'react'
import axios from 'axios'

const API = '/api'

export interface TranslationLanguageItem {
  lang: string
  targetFile: string
  status: 'pending' | 'done'
}

export interface TranslationTask {
  id: string
  createdAt: number
  updatedAt: number
  status: 'pending' | 'in_progress' | 'done'
  theme: string
  sourceLang: string
  sourceFile: string
  reelCount: number
  reels: { title: string; hook: string; lineCount: number }[]
  existingLanguages: string[]
  missingLanguages: TranslationLanguageItem[]
}

interface Props {
  tasks: TranslationTask[]
  onTasksChange: () => void
  onThemeIngested: (theme: string, lang: string) => void
}

function detectFromHtmlAndFilename(filename: string, html: string): { themeName: string; lang: string; reelCount: number | null } {
  // Filename pattern: "Theme Name - lang.html"
  const base = filename.replace(/\.html?$/i, '').trim()
  const dashIdx = base.lastIndexOf(' - ')
  let themeName = ''
  let lang = 'en'
  if (dashIdx > 0) {
    themeName = base.slice(0, dashIdx).trim()
    lang = base.slice(dashIdx + 3).trim() || 'en'
  } else {
    themeName = base
  }

  // Fallback to <title> if filename didn't have " - lang"
  if (!dashIdx || dashIdx <= 0) {
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i)
    if (titleMatch?.[1]) {
      const cleaned = titleMatch[1].replace(/\s*[—–-]\s*TheAgentStands.*$/i, '').trim()
      if (cleaned) themeName = cleaned
    }
  }

  // Quick estimate of reel count from `const R = [...]`
  let reelCount: number | null = null
  const rMatch = html.match(/const\s+R\s*=\s*(\[[\s\S]*?\])\s*;/)
  if (rMatch) {
    const matches = rMatch[1].match(/\bn\s*:/g)
    if (matches) reelCount = matches.length
  }

  return { themeName, lang, reelCount }
}

export default function ThemeIngestPanel({ tasks, onTasksChange, onThemeIngested }: Props) {
  const [dragging, setDragging] = useState(false)
  const [pendingFile, setPendingFile] = useState<{ name: string; html: string; reelCount: number | null } | null>(null)
  const [themeName, setThemeName] = useState('')
  const [lang, setLang] = useState('en')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const handleFile = async (file: File) => {
    setError('')
    setSuccessMsg('')
    if (!/\.html?$/i.test(file.name)) {
      setError('Please drop or select an .html theme file.')
      return
    }
    const html = await file.text()
    const detected = detectFromHtmlAndFilename(file.name, html)
    setPendingFile({ name: file.name, html, reelCount: detected.reelCount })
    setThemeName(detected.themeName)
    setLang(detected.lang)
  }

  const handleIngest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pendingFile) return
    setBusy(true)
    setError('')
    setSuccessMsg('')
    try {
      const { data } = await axios.post<{
        theme: string
        lang: string
        reelCount: number
        task: TranslationTask
      }>(`${API}/themes/ingest`, {
        html: pendingFile.html,
        themeName: themeName.trim(),
        lang: lang.trim(),
      })
      setSuccessMsg(`Ingested "${data.theme}" (${data.lang}, ${data.reelCount} reels). ${data.task.missingLanguages.length} translation(s) queued.`)
      setPendingFile(null)
      setThemeName('')
      onTasksChange()
      onThemeIngested(data.theme, data.lang)
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err) ? (err.response?.data?.error || err.message) : String(err)
      setError(msg)
    } finally {
      setBusy(false)
    }
  }

  const toggleLanguageStatus = async (taskId: string, item: TranslationLanguageItem) => {
    const nextStatus = item.status === 'done' ? 'pending' : 'done'
    try {
      await axios.patch(`${API}/translation-tasks/${encodeURIComponent(taskId)}`, {
        lang: item.lang,
        langStatus: nextStatus,
      })
      onTasksChange()
    } catch (e) {
      console.error('Failed to update task', e)
    }
  }

  const deleteTask = async (taskId: string) => {
    try {
      await axios.delete(`${API}/translation-tasks/${encodeURIComponent(taskId)}`)
      onTasksChange()
    } catch (e) {
      console.error('Failed to delete task', e)
    }
  }

  return (
    <div className="ingest-section">
      <div className="sec">Ingest HTML Theme</div>
      <div
        className={`ingest-dropzone${dragging ? ' dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          const f = e.dataTransfer.files?.[0]
          if (f) void handleFile(f)
        }}
        onClick={() => fileInputRef.current?.click()}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".html,.htm"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void handleFile(f)
            e.target.value = ''
          }}
        />
        <div className="ingest-drop-title">
          {pendingFile ? `📄 ${pendingFile.name}` : 'Drop HTML theme page here or click to browse'}
        </div>
        <small className="note">
          {pendingFile
            ? `${pendingFile.reelCount !== null ? `${pendingFile.reelCount} reels detected` : 'Ready to ingest'}`
            : 'Saves to themes/ & creates translation task'}
        </small>
      </div>

      {pendingFile && (
        <form className="ingest-form" onSubmit={handleIngest}>
          <input
            className="vo-in"
            type="text"
            value={themeName}
            onChange={(e) => setThemeName(e.target.value)}
            placeholder="Theme name"
            required
          />
          <div className="lib-pick">
            <input
              className="vo-in"
              type="text"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              placeholder="Lang (e.g. en)"
              required
            />
            <button className="vo-btn primary" type="submit" disabled={busy}>
              {busy ? 'Ingesting…' : 'Ingest & Task'}
            </button>
          </div>
        </form>
      )}

      {error && <p className="note err">{error}</p>}
      {successMsg && <p className="note ok">{successMsg}</p>}

      <div className="sec">Translation Tasks · {tasks.length}</div>
      {tasks.length === 0 ? (
        <p className="note">No translation tasks yet. Ingest an HTML theme above to generate one.</p>
      ) : (
        <div className="task-list">
          {tasks.map((t) => {
            const doneCount = t.missingLanguages.filter((m) => m.status === 'done').length
            const totalMissing = t.missingLanguages.length
            return (
              <div key={t.id} className="task-card">
                <div className="task-card-head">
                  <div className="task-card-title">
                    <b>{t.theme}</b>
                    <small>{t.sourceLang.toUpperCase()} · {t.reelCount} reel(s)</small>
                  </div>
                  <span className={`task-status ${t.status}`}>
                    {totalMissing === 0 ? 'complete' : `${doneCount}/${totalMissing}`}
                  </span>
                </div>
                {totalMissing > 0 ? (
                  <div className="task-langs">
                    {t.missingLanguages.map((item) => (
                      <label key={item.lang} className={`task-lang-chip${item.status === 'done' ? ' done' : ''}`} title={item.targetFile}>
                        <input
                          type="checkbox"
                          checked={item.status === 'done'}
                          onChange={() => void toggleLanguageStatus(t.id, item)}
                        />
                        <span>{item.lang}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <small className="note">All known languages present.</small>
                )}
                <div className="task-card-foot">
                  <small className="note">Target: {t.theme} - &lt;lang&gt;.html</small>
                  <button type="button" className="vo-btn quiet" onClick={() => void deleteTask(t.id)}>Dismiss</button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
