import {
  AddRounded,
  DeleteRounded,
  EditRounded,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Typography,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { showNotice } from '@/services/notice-service'

import { ImportNodesDialog } from './import-nodes-dialog'
import { NodeEditorDialog } from './node-editor-dialog'
import type { UriImportError } from './uri-import'

interface Props {
  open: boolean
  nodes: IProxyConfig[]
  onClose: () => void
  onSave: (originalName: string, proxy: IProxyConfig) => Promise<void>
  onDelete: (name: string) => Promise<void>
  onImport: (
    text: string,
  ) => Promise<{ added: number; errors: UriImportError[] }>
}

export const ManageNodesDialog = ({
  open,
  nodes,
  onClose,
  onSave,
  onDelete,
  onImport,
}: Props) => {
  const { t } = useTranslation()
  const [editing, setEditing] = useState<IProxyConfig | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [confirmName, setConfirmName] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const doDelete = async (name: string) => {
    setBusy(true)
    try {
      await onDelete(name)
      showNotice.success({ key: 'nodes.deleted', params: { name } })
      setConfirmName(null)
    } catch (err) {
      showNotice.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{t('nodes.manage.title')}</DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        <Stack direction="row" spacing={1} sx={{ mb: 1.5 }}>
          <Button
            size="small"
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => setImportOpen(true)}
          >
            {t('appRouting.actions.import')}
          </Button>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ alignSelf: 'center' }}
          >
            {t('nodes.manage.hint')}
          </Typography>
        </Stack>

        {nodes.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
            {t('nodes.manage.empty')}
          </Typography>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {nodes.map((n) => {
              const p = n as any
              return (
                <Box
                  key={p.name}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                    p: 1,
                    borderRadius: 1.5,
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography
                      sx={{ fontWeight: 600, fontSize: 13.5 }}
                      noWrap
                    >
                      {p.name}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      noWrap
                      sx={{ fontFamily: 'monospace' }}
                    >
                      {p.type} · {p.server}:{p.port}
                    </Typography>
                  </Box>
                  <Chip size="small" label={p.type} variant="outlined" />
                  <IconButton size="small" onClick={() => setEditing(n)}>
                    <EditRounded fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => setConfirmName(p.name)}
                  >
                    <DeleteRounded fontSize="small" />
                  </IconButton>
                </Box>
              )
            })}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('shared.actions.close')}</Button>
      </DialogActions>

      <NodeEditorDialog
        key={(editing as any)?.name ?? 'none'}
        open={!!editing}
        proxy={editing}
        onClose={() => setEditing(null)}
        onSubmit={onSave}
      />

      <ImportNodesDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={onImport}
      />

      <Dialog open={!!confirmName} onClose={() => setConfirmName(null)}>
        <DialogTitle>{t('nodes.confirmDelete.title')}</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            {t('nodes.confirmDelete.body', { name: confirmName })}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmName(null)}>
            {t('shared.actions.cancel')}
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={busy}
            onClick={() => confirmName && doDelete(confirmName)}
          >
            {t('shared.actions.delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  )
}
