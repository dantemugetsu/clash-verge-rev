import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { showNotice } from '@/services/notice-service'

import type { UriImportError } from './uri-import'

interface Props {
  open: boolean
  onClose: () => void
  onImport: (
    text: string,
  ) => Promise<{ added: number; errors: UriImportError[] }>
}

export const ImportNodesDialog = ({ open, onClose, onImport }: Props) => {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<UriImportError[]>([])

  const reset = () => {
    setText('')
    setErrors([])
  }

  const submit = async () => {
    if (!text.trim()) return
    setBusy(true)
    setErrors([])
    try {
      const res = await onImport(text)
      if (res.added > 0) {
        showNotice.success({
          key: 'appRouting.import.added',
          params: { count: res.added },
        })
        setText('')
      }
      if (res.errors.length) setErrors(res.errors)
      else onClose()
    } catch (err) {
      showNotice.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      onClose={() => {
        reset()
        onClose()
      }}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>{t('appRouting.import.title')}</DialogTitle>
      <DialogContent
        sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}
      >
        <Typography variant="body2" color="text.secondary">
          {t('appRouting.import.hint')}
        </Typography>
        <TextField
          multiline
          minRows={8}
          maxRows={16}
          fullWidth
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            'vless://uuid@host:443?...#name\nvmess://eyJ2Ij...\nss://method:pass@host:port#name'
          }
          slotProps={{
            htmlInput: {
              autoCorrect: 'off',
              autoCapitalize: 'off',
              spellCheck: false,
            },
          }}
        />
        {errors.length > 0 && (
          <Box
            sx={{
              color: 'error.main',
              fontSize: 12,
              maxHeight: 150,
              overflow: 'auto',
              fontFamily: 'monospace',
            }}
          >
            {errors.map((er) => (
              <div key={er.id}>{`${er.uri} — ${er.message}`}</div>
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button
          onClick={() => {
            reset()
            onClose()
          }}
        >
          {t('shared.actions.cancel')}
        </Button>
        <Button
          variant="contained"
          disabled={busy || !text.trim()}
          onClick={submit}
        >
          {t('appRouting.import.action')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
