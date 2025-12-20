import { useState, useEffect } from 'react'
import { Trash2, FileText, Image as ImageIcon, File } from 'lucide-react'
import { format } from 'date-fns'

interface ClipboardItem {
  id: string
  type: 'text' | 'image' | 'file'
  content: string
  preview?: string
  createdAt: number
  isFavorite?: boolean
}

function App() {
  const [history, setHistory] = useState<ClipboardItem[]>([])
  const [filter, setFilter] = useState<'all' | 'text' | 'image' | 'file'>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    loadHistory()
    const unsubscribe = window.api.onNewItem((item) => {
      setHistory(prev => [item, ...prev])
    })
    return unsubscribe
  }, [])

  const loadHistory = async () => {
    const items = await window.api.getHistory()
    setHistory(items || [])
    setLoading(false)
  }

  const handleClear = async () => {
    if (confirm('Are you sure you want to clear all history?')) {
      await window.api.clearHistory()
      setHistory([])
      setSelectedId(null)
    }
  }

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation()
    await window.api.deleteItem(id)
    setHistory(prev => prev.filter(item => item.id !== id))
    if (selectedId === id) setSelectedId(null)
  }

  const copyToClipboard = async (item: ClipboardItem) => {
    // In a real app, we would write back to clipboard using ipcRenderer
    // But for now, user can manually select text. 
    // Ideally: window.api.writeToClipboard(item)
    // We haven't implemented that in main yet. 
    // Just selecting card sets it as active? 
    // It's a clipboard MANAGING app, so clicking usually copies it back.
    // For now we just show UI.
    // We can use navigator.clipboard if app is focused?
    if (item.type === 'text') {
      try {
        await navigator.clipboard.writeText(item.content)
      } catch (e) {
        console.error('Failed to copy', e)
      }
    }
  }

  const filteredHistory = history.filter(item => {
    if (filter === 'all') return true
    return item.type === filter
  })

  return (
    <div className="app-container">
      <header className="header">
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <h2 style={{ margin: 0, color: 'var(--accent-blue)' }}>RetroClip</h2>
          <div className="filters">
            <button className={filter === 'all' ? 'primary' : ''} onClick={() => setFilter('all')}>All</button>
            <button className={filter === 'text' ? 'primary' : ''} onClick={() => setFilter('text')}><FileText size={14} /></button>
            <button className={filter === 'image' ? 'primary' : ''} onClick={() => setFilter('image')}><ImageIcon size={14} /></button>
            <button className={filter === 'file' ? 'primary' : ''} onClick={() => setFilter('file')}><File size={14} /></button>
          </div>
        </div>
        <div>
          <button onClick={handleClear} title="Clear All"><Trash2 size={16} /></button>
        </div>
      </header>

      <main className="content">
        {loading ? (
          <div>Loading...</div>
        ) : filteredHistory.length === 0 ? (
          <div style={{ textAlign: 'center', marginTop: '2rem', color: 'var(--text-secondary)' }}>
            No items found. Start copying!
          </div>
        ) : (
          filteredHistory.map(item => (
            <div
              key={item.id}
              className={`card ${selectedId === item.id ? 'selected' : ''}`}
              onClick={() => {
                setSelectedId(item.id)
                copyToClipboard(item)
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span className={`tag ${item.type}`}>
                  {item.type.toUpperCase()}
                </span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  {format(item.createdAt, 'MMM d, h:mm a')}
                </span>
              </div>

              <div style={{ wordBreak: 'break-all', maxHeight: '100px', overflow: 'hidden' }}>
                {item.type === 'image' ? (
                  <img src={item.preview || item.content} className="preview-image" alt="Clipboard" />
                ) : (
                  item.content
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
                <button
                  onClick={(e) => handleDelete(e, item.id)}
                  style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))
        )}
      </main>
    </div>
  )
}

export default App
