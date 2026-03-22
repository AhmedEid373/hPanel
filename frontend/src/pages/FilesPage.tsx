import { useEffect, useState, useRef } from 'react'
import client from '../api/client'
import {
  Folder, File, FileText, Image, Archive, Code, ChevronRight,
  Home, Upload, FolderPlus, RefreshCw, Download, Trash2,
  Edit2, X, Save, ArrowLeft, Eye
} from 'lucide-react'

interface FileEntry {
  name: string; path: string; is_dir: boolean
  size: number; size_human: string; mode: string
  modified_at: string; extension: string
}

const textExts = new Set(['.txt','.md','.sh','.conf','.cfg','.ini','.log','.env',
  '.js','.ts','.jsx','.tsx','.json','.yaml','.yml','.toml','.xml','.html',
  '.css','.scss','.php','.py','.go','.rs','.c','.cpp','.h','.java','.sql',
  '.htaccess','.nginx','.service','.timer'])
const imgExts  = new Set(['.jpg','.jpeg','.png','.gif','.webp','.svg','.ico'])
const archiveExts = new Set(['.zip','.tar','.gz','.bz2','.xz','.rar','.7z'])

function fileIcon(entry: FileEntry) {
  if (entry.is_dir) return <Folder size={16} className="text-amber-400 flex-shrink-0" />
  if (imgExts.has(entry.extension)) return <Image size={16} className="text-purple-400 flex-shrink-0" />
  if (archiveExts.has(entry.extension)) return <Archive size={16} className="text-orange-400 flex-shrink-0" />
  if (['.js','.ts','.tsx','.jsx','.go','.py','.php','.sh','.json'].includes(entry.extension))
    return <Code size={16} className="text-cyber-400 flex-shrink-0" />
  if (textExts.has(entry.extension)) return <FileText size={16} className="text-emerald-400 flex-shrink-0" />
  return <File size={16} className="text-slate-500 flex-shrink-0" />
}

function pathParts(path: string) {
  if (path === '/') return [{ label: '/', path: '/' }]
  const parts = path.split('/').filter(Boolean)
  return [
    { label: '/', path: '/' },
    ...parts.map((p, i) => ({ label: p, path: '/' + parts.slice(0, i + 1).join('/') }))
  ]
}

export function FilesPage() {
  const [path, setPath]     = useState('/')
  const [entries, setEntries] = useState<FileEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError]   = useState('')

  // Editor
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorPath, setEditorPath] = useState('')
  const [editorContent, setEditorContent] = useState('')
  const [editorSaving, setEditorSaving] = useState(false)
  const [editorError, setEditorError] = useState('')
  const [isBinary, setIsBinary] = useState(false)

  // Rename
  const [renaming, setRenaming] = useState<FileEntry | null>(null)
  const [renameVal, setRenameVal] = useState('')

  // New folder
  const [newFolder, setNewFolder] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')

  const uploadRef = useRef<HTMLInputElement>(null)

  async function load(p = path) {
    setLoading(true); setError('')
    try {
      const r = await client.get('/files/list', { params: { path: p } })
      const d = r.data?.data
      if (!d) throw new Error('API yanıt hatası: ' + JSON.stringify(r.data).slice(0, 100))
      setEntries(d.entries ?? [])
      setPath(d.path ?? p)
    } catch (e: any) {
      setError(e?.response?.data?.error || e?.message || 'Bağlantı hatası')
    } finally { setLoading(false) }
  }

  useEffect(() => { load('/') }, [])

  async function openFile(entry: FileEntry) {
    if (entry.is_dir) { load(entry.path); return }
    if (imgExts.has(entry.extension)) {
      window.open(`/api/files/download?path=${encodeURIComponent(entry.path)}`, '_blank'); return
    }
    if (!textExts.has(entry.extension) && entry.size > 0) {
      if (!confirm('Bu dosya düzenlenemeyebilir. Yine de açmak istiyor musunuz?')) return
    }
    try {
      const r = await client.get('/files/read', { params: { path: entry.path } })
      setEditorPath(entry.path)
      setEditorContent(r.data.data.content)
      setIsBinary(r.data.data.is_binary)
      setEditorOpen(true)
      setEditorError('')
    } catch (e: any) {
      alert(e?.response?.data?.error || 'Dosya açılamadı')
    }
  }

  async function saveFile() {
    setEditorSaving(true); setEditorError('')
    try {
      await client.post('/files/write', { path: editorPath, content: editorContent })
    } catch (e: any) {
      setEditorError(e?.response?.data?.error || 'Kayıt başarısız')
    } finally { setEditorSaving(false) }
  }

  async function deleteEntry(entry: FileEntry) {
    if (!confirm(`"${entry.name}" ${entry.is_dir ? 'klasörü ve içeriği' : 'dosyası'} silinecek. Emin misiniz?`)) return
    await client.delete('/files', { params: { path: entry.path } })
    load()
  }

  async function handleRename(e: React.FormEvent) {
    e.preventDefault()
    if (!renaming) return
    const newPath = path.replace(/\/$/, '') + '/' + renameVal
    await client.post('/files/rename', { old_path: renaming.path, new_path: newPath })
    setRenaming(null)
    load()
  }

  async function handleNewFolder(e: React.FormEvent) {
    e.preventDefault()
    await client.post('/files/mkdir', { path: path.replace(/\/$/, '') + '/' + newFolderName })
    setNewFolder(false); setNewFolderName(''); load()
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return
    const form = new FormData()
    form.append('file', file)
    form.append('path', path)
    await client.post('/files/upload', form, { headers: { 'Content-Type': 'multipart/form-data' } })
    load()
    e.target.value = ''
  }

  const parts = pathParts(path)

  return (
    <div className="flex flex-col h-full">
      {/* Top bar */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-surface-600/40 bg-surface-800/50 flex-wrap gap-y-2">
        {/* Breadcrumb */}
        <div className="flex items-center gap-1 flex-1 min-w-0 overflow-x-auto">
          <Home size={13} className="text-slate-500 flex-shrink-0" />
          {parts.map((p, i) => (
            <div key={p.path} className="flex items-center gap-1">
              {i > 0 && <ChevronRight size={11} className="text-slate-700 flex-shrink-0" />}
              <button
                onClick={() => load(p.path)}
                className="text-xs font-mono text-slate-400 hover:text-cyber-400 transition-colors whitespace-nowrap"
              >
                {p.label}
              </button>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {path !== '/' && (
            <button onClick={() => load(parts[parts.length-2]?.path || '/')}
              className="p-1.5 text-slate-500 hover:text-slate-200 hover:bg-surface-700 rounded-lg transition-colors">
              <ArrowLeft size={14} />
            </button>
          )}
          <button onClick={() => load()} className="p-1.5 text-slate-500 hover:text-cyber-400 hover:bg-surface-700 rounded-lg transition-colors">
            <RefreshCw size={13} />
          </button>
          <button onClick={() => setNewFolder(true)} className="p-1.5 text-slate-500 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-colors">
            <FolderPlus size={14} />
          </button>
          <button onClick={() => uploadRef.current?.click()} className="p-1.5 text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors">
            <Upload size={14} />
          </button>
          <input ref={uploadRef} type="file" className="hidden" onChange={handleUpload} />
        </div>
      </div>

      {/* New folder bar */}
      {newFolder && (
        <form onSubmit={handleNewFolder} className="flex items-center gap-2 px-4 py-2 bg-surface-700/50 border-b border-surface-600/30">
          <FolderPlus size={13} className="text-amber-400" />
          <input autoFocus className="input text-xs flex-1" placeholder="Klasör adı" value={newFolderName}
            onChange={e => setNewFolderName(e.target.value)} required />
          <button type="submit" className="btn-primary text-xs py-1.5">Oluştur</button>
          <button type="button" onClick={() => setNewFolder(false)} className="btn-ghost text-xs py-1.5">İptal</button>
        </form>
      )}

      {/* File list */}
      <div className="flex-1 overflow-y-auto">
        {loading && <div className="p-8 text-center text-slate-500 text-sm font-mono">// yükleniyor...</div>}
        {error && <div className="p-4 text-red-400 text-xs font-mono">{error}</div>}
        {!loading && (
          <table className="w-full">
            <thead className="sticky top-0">
              <tr className="border-b border-surface-700/50 bg-surface-900/80 backdrop-blur-sm">
                <th className="text-left text-[10px] font-mono text-slate-600 px-4 py-2 uppercase tracking-widest">İsim</th>
                <th className="text-left text-[10px] font-mono text-slate-600 px-3 py-2 uppercase tracking-widest hidden sm:table-cell">Boyut</th>
                <th className="text-left text-[10px] font-mono text-slate-600 px-3 py-2 uppercase tracking-widest hidden md:table-cell">İzinler</th>
                <th className="text-left text-[10px] font-mono text-slate-600 px-3 py-2 uppercase tracking-widest hidden lg:table-cell">Tarih</th>
                <th className="w-20 px-3 py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-700/20">
              {entries.map(entry => (
                <tr key={entry.path}
                  className="hover:bg-surface-700/30 transition-colors group cursor-pointer"
                  onDoubleClick={() => openFile(entry)}
                >
                  <td className="px-4 py-2.5" onClick={() => openFile(entry)}>
                    <div className="flex items-center gap-2.5">
                      {fileIcon(entry)}
                      {renaming?.path === entry.path ? (
                        <form onSubmit={handleRename} onClick={e => e.stopPropagation()} className="flex gap-1">
                          <input autoFocus className="input text-xs py-0.5 w-36"
                            value={renameVal} onChange={e => setRenameVal(e.target.value)} />
                          <button type="submit" className="text-cyber-400 hover:text-cyber-300"><Save size={12} /></button>
                          <button type="button" onClick={() => setRenaming(null)} className="text-slate-500"><X size={12} /></button>
                        </form>
                      ) : (
                        <span className={`text-sm font-medium truncate max-w-xs ${entry.is_dir ? 'text-amber-300' : 'text-slate-200'}`}>
                          {entry.name}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-600 font-mono hidden sm:table-cell">
                    {entry.is_dir ? '—' : entry.size_human}
                  </td>
                  <td className="px-3 py-2.5 text-xs text-slate-700 font-mono hidden md:table-cell">{entry.mode}</td>
                  <td className="px-3 py-2.5 text-xs text-slate-600 hidden lg:table-cell">
                    {new Date(entry.modified_at).toLocaleDateString('tr-TR')}
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity justify-end">
                      {textExts.has(entry.extension) && !entry.is_dir && (
                        <button onClick={e => { e.stopPropagation(); openFile(entry) }}
                          className="p-1.5 text-slate-500 hover:text-cyber-400 hover:bg-cyber-500/10 rounded-lg transition-colors">
                          <Edit2 size={12} />
                        </button>
                      )}
                      {!entry.is_dir && (
                        <a href={`/api/files/download?path=${encodeURIComponent(entry.path)}`}
                          onClick={e => e.stopPropagation()}
                          className="p-1.5 text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition-colors">
                          <Download size={12} />
                        </a>
                      )}
                      <button onClick={e => { e.stopPropagation(); setRenaming(entry); setRenameVal(entry.name) }}
                        className="p-1.5 text-slate-500 hover:text-slate-200 hover:bg-surface-600 rounded-lg transition-colors">
                        <Edit2 size={12} />
                      </button>
                      <button onClick={e => { e.stopPropagation(); deleteEntry(entry) }}
                        className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Editor modal */}
      {editorOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex flex-col">
          <div className="flex items-center gap-3 px-4 py-3 bg-surface-800 border-b border-surface-600/50 flex-shrink-0">
            <Code size={14} className="text-cyber-400" />
            <span className="text-xs font-mono text-slate-300 flex-1 truncate">{editorPath}</span>
            {editorError && <span className="text-red-400 text-xs">{editorError}</span>}
            <div className="flex gap-2">
              {!isBinary && (
                <button onClick={saveFile} disabled={editorSaving}
                  className="btn-primary text-xs py-1.5 flex items-center gap-1.5">
                  <Save size={13} />{editorSaving ? 'Kaydediliyor...' : 'Kaydet'}
                </button>
              )}
              <button onClick={() => setEditorOpen(false)} className="btn-ghost text-xs py-1.5">
                <X size={14} />
              </button>
            </div>
          </div>
          {isBinary ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Eye size={40} className="text-slate-700 mx-auto mb-3" />
                <p className="text-slate-500 text-sm">Binary dosya — düzenlenemez</p>
                <p className="text-slate-600 text-xs mt-1">İndirebilirsiniz</p>
              </div>
            </div>
          ) : (
            <textarea
              className="flex-1 resize-none bg-surface-950 text-slate-200 font-mono text-xs p-4 outline-none leading-relaxed"
              value={editorContent}
              onChange={e => setEditorContent(e.target.value)}
              spellCheck={false}
              style={{ tabSize: 2 }}
            />
          )}
        </div>
      )}
    </div>
  )
}
