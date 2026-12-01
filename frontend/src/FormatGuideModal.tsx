import { FORMAT_TEMPLATES, type FormatId } from './formats'

interface Props {
  open: boolean
  activeFormatId: FormatId
  onSelectFormat: (id: FormatId) => void
  onClose: () => void
}

const LINKEDIN_NOTES: Record<FormatId, { badge: string; ok: boolean; tip: string }> = {
  A: {
    badge: 'Universal Sweet Spot · LinkedIn OK',
    ok: true,
    tip: 'Safe across carousels, LinkedIn, Instagram, and X without cropping. Ideal if you want one master layout that works everywhere.',
  },
  B: {
    badge: 'Max Feed Space · LinkedIn OK (4:5 limit)',
    ok: true,
    tip: 'Captures the maximum vertical height LinkedIn allows (4:5) and ≥1080px width. Best for infographics, storytelling, and dense captions.',
  },
  C: {
    badge: 'Widescreen · LinkedIn OK',
    ok: true,
    tip: 'Full HD 16:9 within LinkedIn’s 3:1–4:5 range. Best for presentations, product demos, and YouTube/desktop playback.',
  },
  D: {
    badge: 'Short-Form Video · Taller than 4:5',
    ok: false,
    tip: 'Built for Reels, Stories, TikTok, and Shorts. Exceeds LinkedIn’s 4:5 feed image limit — use B (4:5) or A (1:1) for LinkedIn posts.',
  },
  E: {
    badge: 'Link Card · LinkedIn OK',
    ok: true,
    tip: 'Standard OpenGraph / link preview ratio (1.91:1). Best for article headers and professional announcements.',
  },
}

export default function FormatGuideModal({ open, activeFormatId, onSelectFormat, onClose }: Props) {
  if (!open) return null

  return (
    <div className="guide-backdrop" role="dialog" aria-modal="true" aria-label="Creator Format & Dimension Guide" onClick={onClose}>
      <div className="guide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="guide-header">
          <div>
            <h2>Creator Format &amp; Dimension Guide</h2>
            <p className="note">Choose the format that maximizes usable stage area for your content and target platform.</p>
          </div>
          <button type="button" className="vo-btn quiet" onClick={onClose} aria-label="Close guide">✕ Close</button>
        </div>

        <div className="guide-body">
          <div className="guide-callout">
            <strong>LinkedIn &amp; Multi-Platform Sweet Spot</strong>
            <p>
              LinkedIn recommends images <strong>≥ 1080 px wide</strong> with aspect ratios between <strong>3:1 and 4:5</strong>.
              Templates <strong>A (1:1)</strong>, <strong>B (4:5)</strong>, <strong>C (16:9)</strong>, and <strong>E (1.91:1)</strong> all stay inside that window.
              For maximum feed real estate without losing space, use <strong>B — Portrait (1080 × 1350)</strong>; for a single layout that repurposes cleanly across all feeds and carousels, use <strong>A — Square (1080 × 1080)</strong>.
            </p>
          </div>

          <div className="guide-grid">
            {FORMAT_TEMPLATES.map((tpl) => {
              const info = LINKEDIN_NOTES[tpl.id]
              const isCurrent = tpl.id === activeFormatId
              return (
                <div key={tpl.id} className={`guide-card${isCurrent ? ' active' : ''}`}>
                  <div className="guide-card-top">
                    <div>
                      <div className="guide-card-title">{tpl.label}</div>
                      <div className="guide-card-dims">{tpl.width} × {tpl.height} · {tpl.ratio}</div>
                    </div>
                    <span className={`guide-badge ${info.ok ? 'ok' : 'warn'}`}>{info.badge}</span>
                  </div>
                  <div className="guide-card-use"><strong>Primary use:</strong> {tpl.primaryUse}</div>
                  <p className="guide-card-tip">{info.tip}</p>
                  <button
                    type="button"
                    className={`vo-btn${isCurrent ? ' primary' : ''}`}
                    onClick={() => {
                      onSelectFormat(tpl.id)
                      onClose()
                    }}
                  >
                    {isCurrent ? '✓ Active Format' : `Use ${tpl.id} (${tpl.ratio})`}
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
