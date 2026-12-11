import {
  AddRounded,
  DeleteRounded,
  EditRounded,
  FileDownloadRounded,
  RefreshRounded,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BaseEmpty, BaseSearchBox } from '@/components/base'

import { AppRouteDialog } from './app-route-dialog'
import type { AppRule } from './app-rules'
import { ImportNodesDialog } from './import-nodes-dialog'
import type { UriImportError } from './uri-import'

interface Props {
  rules: AppRule[]
  targets: string[]
  onAdd: (r: Omit<AppRule, 'index'>) => Promise<void>
  onUpdate: (oldRule: AppRule, r: Omit<AppRule, 'index'>) => Promise<void>
  onDelete: (r: AppRule) => Promise<void>
  onReload: () => Promise<unknown>
  onImport: (
    text: string,
  ) => Promise<{ added: number; errors: UriImportError[] }>
}

export const AppRoutingTable = ({
  rules,
  targets,
  onAdd,
  onUpdate,
  onDelete,
  onReload,
  onImport,
}: Props) => {
  const { t } = useTranslation()
  const [match, setMatch] = useState<(s: string) => boolean>(() => () => true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<AppRule | null>(null)

  const filtered = rules.filter((r) => match(r.value) || match(r.target))

  const openAdd = () => {
    setEditing(null)
    setDialogOpen(true)
  }
  const openEdit = (r: AppRule) => {
    setEditing(r)
    setDialogOpen(true)
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
      }}
    >
      <Stack direction="row" spacing={1} sx={{ mb: 1, alignItems: 'center' }}>
        <Box sx={{ flex: 1 }}>
          <BaseSearchBox onSearch={(m) => setMatch(() => m)} />
        </Box>
        <Button
          size="small"
          variant="contained"
          startIcon={<AddRounded />}
          onClick={openAdd}
        >
          {t('appRouting.actions.add')}
        </Button>
        <Tooltip title={t('appRouting.import.title')}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<FileDownloadRounded />}
            onClick={() => setImportOpen(true)}
          >
            {t('appRouting.actions.import')}
          </Button>
        </Tooltip>
        <Tooltip title={t('appRouting.actions.reload')}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<RefreshRounded />}
            onClick={() => onReload()}
          >
            {t('appRouting.actions.reload')}
          </Button>
        </Tooltip>
      </Stack>

      {filtered.length === 0 ? (
        <Box sx={{ flex: 1 }}>
          <BaseEmpty />
        </Box>
      ) : (
        <Box sx={{ flex: 1, overflow: 'auto' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>{t('appRouting.table.app')}</TableCell>
                <TableCell>{t('appRouting.table.matchType')}</TableCell>
                <TableCell>{t('appRouting.table.target')}</TableCell>
                <TableCell align="right">
                  {t('appRouting.table.actions')}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={`${r.matchType}:${r.value}:${r.target}`} hover>
                  <TableCell sx={{ fontFamily: 'monospace' }}>
                    {r.value}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={
                        r.matchType === 'name'
                          ? t('appRouting.match.name')
                          : t('appRouting.match.path')
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color="primary"
                      variant="outlined"
                      label={r.target}
                    />
                  </TableCell>
                  <TableCell align="right">
                    <IconButton
                      size="small"
                      onClick={() => openEdit(r)}
                      aria-label="edit"
                    >
                      <EditRounded fontSize="small" />
                    </IconButton>
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => onDelete(r)}
                      aria-label="delete"
                    >
                      <DeleteRounded fontSize="small" />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      <AppRouteDialog
        key={
          editing
            ? `edit:${editing.matchType}:${editing.value}:${editing.target}`
            : 'add'
        }
        open={dialogOpen}
        initial={editing}
        targets={targets}
        onClose={() => setDialogOpen(false)}
        onSubmit={(r) => (editing ? onUpdate(editing, r) : onAdd(r))}
      />

      <ImportNodesDialog
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={onImport}
      />
    </Box>
  )
}
