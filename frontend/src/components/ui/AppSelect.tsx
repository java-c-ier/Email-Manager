import { useRef, useState } from 'react'
import Select, { SelectChangeEvent } from '@mui/material/Select'
import MenuItem from '@mui/material/MenuItem'
import FormControl from '@mui/material/FormControl'

export interface SelectOption {
  value: string | number
  label: string
}

interface AppSelectProps {
  value: string | number
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  required?: boolean
  disabled?: boolean
  style?: React.CSSProperties
  className?: string
}

const SX = {
  '& .MuiSelect-select': {
    padding: '5px 10px',
    fontSize: '0.78rem',
    color: 'var(--text-primary)',
    background: 'var(--navy-700)',
    borderRadius: '8px',
  },
  '& .MuiOutlinedInput-notchedOutline': {
    borderColor: 'var(--border-accent)',
    borderRadius: '8px',
  },
  '&:hover .MuiOutlinedInput-notchedOutline': {
    borderColor: 'rgba(20,97,210,0.3)',
  },
  '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
    borderColor: '#1461d2',
    borderWidth: '1px',
    boxShadow: '0 0 0 3px rgba(20,97,210,0.15)',
  },
  '& .MuiSvgIcon-root': {
    color: 'var(--text-muted)',
  },
  background: 'var(--navy-700)',
  borderRadius: '8px',
}

const PAPER_SX = {
  background: 'var(--navy-800)',
  border: '1px solid rgba(20,97,210,0.15)',
  borderRadius: '10px',
  boxShadow: '0 16px 48px rgba(0,0,0,0.5)',
  overflow: 'hidden',
  '& .MuiList-root': { padding: '4px' },
  '& .MuiMenuItem-root': {
    fontSize: '0.78rem !important',
    lineHeight: '1.3 !important',
    color: 'var(--text-secondary)',
    padding: '6px 10px !important',
    minHeight: '0 !important',
    borderRadius: '6px',
    '&:hover': { background: 'rgba(20,97,210,0.12)', color: 'var(--text-primary)' },
    '&.Mui-selected': { background: 'rgba(20,97,210,0.18)', color: 'var(--badge-blue)' },
    '&.Mui-selected:hover': { background: 'rgba(20,97,210,0.26)' },
  },
}

export default function AppSelect({ value, onChange, options, placeholder, required, disabled, style, className }: AppSelectProps) {
  const formRef = useRef<HTMLDivElement>(null)
  const [menuWidth, setMenuWidth] = useState<number | undefined>()

  const handleOpen = () => {
    if (formRef.current) setMenuWidth(formRef.current.offsetWidth)
  }

  return (
    <FormControl ref={formRef} style={style} className={className} size="small">
      <Select
        value={value}
        onChange={(e: SelectChangeEvent<string | number>) => onChange(String(e.target.value))}
        displayEmpty
        required={required}
        disabled={disabled}
        onOpen={handleOpen}
        sx={SX}
        MenuProps={{
          slotProps: {
            list: { dense: true },
            paper: { sx: { ...PAPER_SX, width: menuWidth, minWidth: '0 !important' } },
          },
        }}
      >
        {placeholder && (
          <MenuItem value="" sx={{ color: '#475569 !important', fontStyle: 'italic' }}>
            {placeholder}
          </MenuItem>
        )}
        {options.map(opt => (
          <MenuItem key={opt.value} value={opt.value}>
            {opt.label}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  )
}
