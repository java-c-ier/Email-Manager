import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { adminGetErrors, adminGetMailboxErrors, adminResolveError, adminListMailboxes } from '../../api/admin'
import { format, parseISO } from 'date-fns'
import { CheckCircle, ChevronDown, ChevronUp, Loader2, AlertTriangle } from 'lucide-react'
import CustomSelect from '../ui/CustomSelect'

export default function ErrorLogsTab() {
  const qc = useQueryClient()
  const [filterMailbox, setFilterMailbox] = useState<string>('')
  const [expanded, setExpanded] = useState<string | null>(null)

  const { data: mailboxes = [] } = useQuery({ queryKey: ['admin-mailboxes'], queryFn: adminListMailboxes })
  const { data: errors = [], isLoading } = useQuery({
    queryKey: ['admin-errors', filterMailbox],
    queryFn: () => filterMailbox ? adminGetMailboxErrors(filterMailbox) : adminGetErrors(),
  })
  const resolveMut = useMutation({
    mutationFn: adminResolveError,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-errors'] }),
  })

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        <div>
          <h2 className="text-sm font-semibold text-white">Error Logs</h2>
          <p className="text-xs text-slate-500 mt-0.5">Monitor and resolve mailbox errors</p>
        </div>
        <CustomSelect
          value={filterMailbox}
          onChange={setFilterMailbox}
          placeholder="All mailboxes"
          style={{ minWidth: 180 }}
          options={mailboxes.map(mb => ({ value: mb.id, label: mb.configName }))}
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 size={20} className="animate-spin text-[#1461d2]" /></div>
      ) : errors.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.2)' }}>
            <CheckCircle size={20} className="text-green-400" />
          </div>
          <p className="text-xs text-slate-500">No errors logged</p>
        </div>
      ) : (
        <div className="space-y-2">
          {errors.map(err => (
            <div key={err.id} className="rounded-xl overflow-hidden transition-all"
              style={{
                background: 'var(--navy-800)',
                border: err.resolved ? '1px solid var(--table-border)' : '1px solid rgba(239,68,68,0.18)',
              }}>
              <div className="flex items-center gap-3 px-4 py-3.5">
                {/* Status dot */}
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${err.resolved ? 'bg-green-500' : 'bg-red-500'}`}
                  style={!err.resolved ? { boxShadow: '0 0 6px rgba(239,68,68,0.6)' } : {}} />

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-semibold text-slate-200">{err.errorType || 'Error'}</span>
                    {err.operation && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-medium" style={{ background: 'rgba(20,97,210,0.1)', color: 'var(--badge-blue)', border: '1px solid rgba(20,97,210,0.2)' }}>{err.operation}</span>
                    )}
                    {err.mailboxName && (
                      <span className="text-[10px] text-slate-500">{err.mailboxName}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 truncate mt-1">{err.message}</p>
                </div>

                {/* Date */}
                <span className="text-[10px] text-slate-600 flex-shrink-0 tabular-nums">
                  {err.createdDate ? format(parseISO(err.createdDate), 'MMM d · HH:mm') : ''}
                </span>

                {/* Resolve */}
                {!err.resolved && (
                  <button
                    onClick={() => resolveMut.mutate(err.id)}
                    disabled={resolveMut.isPending}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold flex-shrink-0 disabled:opacity-50 transition-all"
                    style={{ background: 'rgba(34,197,94,0.1)', color: 'var(--badge-green)', border: '1px solid rgba(34,197,94,0.2)' }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'rgba(34,197,94,0.18)')}
                    onMouseLeave={e => (e.currentTarget.style.background = 'rgba(34,197,94,0.1)')}
                  >
                    <CheckCircle size={12} /> Resolve
                  </button>
                )}

                {/* Expand */}
                {err.stackTrace && (
                  <button
                    onClick={() => setExpanded(expanded === err.id ? null : err.id)}
                    className="p-1.5 rounded-lg text-slate-600 hover:text-slate-300 transition-colors flex-shrink-0"
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-hover)')}
                    onMouseLeave={e => (e.currentTarget.style.background = '')}
                  >
                    {expanded === err.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                )}
              </div>

              {expanded === err.id && err.stackTrace && (
                <div className="px-4 pb-4" style={{ borderTop: '1px solid var(--border-subtle)' }}>
                  <div className="flex items-center gap-1.5 mt-3 mb-2">
                    <AlertTriangle size={11} className="text-slate-600" />
                    <span className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider">Stack Trace</span>
                  </div>
                  <pre className="text-[10px] text-slate-500 rounded-lg p-3 overflow-x-auto leading-relaxed max-h-48 overflow-y-auto font-mono"
                    style={{ background: 'var(--navy-950)', border: '1px solid var(--border-subtle)' }}>
                    {err.stackTrace}
                  </pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
