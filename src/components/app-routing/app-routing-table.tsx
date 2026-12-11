import {
  AddRounded,
  DeleteRounded,
  EditRounded,
  RefreshRounded,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  IconButton,
  MenuItem,
  Select,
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
import { useRouteTargets } from './use-route-targets'

interface Props {
  rules: AppRule[]
  targets?: string[]
  onAdd: (r: Omit<AppRule, 'index'>) => Promise<void>
  onUpdate: (oldRule: AppRule, r: Omit<AppRule, 'index'>) => Promise<void>
  onDelete: (r: AppRule) => Promise<void>
  onReload: () => Promise<unknown>
}

export const AppRoutingTable = ({
  rules,
  targets,
  onAdd,
  onUpdate,
  onDelete,
  onReload,
}: Props) => {
  const { t } = useTranslation()
  const viewTargets = useRouteTargets()
  const [match, setMatch] = useState<(s: string) => boolean>(() => () => true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AppRule | null>(null)
  const [switching, setSwitching] = useState<string | null>(null)

  const rowKey = (r: AppRule) => `${r.matchType}:${r.value}:${r.target}`
  const options = Array.from(
    new Set([
      ...(targets ?? []),
      ...viewTargets,
      ...rules.map((r) => r.target),
    ]),
  )

  const quickSwitch = async (r: AppRule, target: string) => {
    if (target === r.target) return
    setSwitching(rowKey(r))
    try {
      await onUpdate(r, {
        matchType: r.matchType,
        value: r.value,
        target,
      })
    } finally {
      setSwitching(null)
    }
  }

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
                    <Tooltip title={t('appRouting.actions.switchHint')}>
                      <Select
                        size="small"
                        value={r.target}
                        disabled={switching === rowKey(r)}
                        onChange={(e) => quickSwitch(r, e.target.value)}
                        sx={{
                          minWidth: 170,
                          fontSize: 13,
                          '& .MuiSelect-select': { py: 0.5 },
                        }}
                      >
                        {options.map((opt) => (
                          <MenuItem key={opt} value={opt} dense>
                            {opt}
                          </MenuItem>
                        ))}
                      </Select>
                    </Tooltip>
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
    </Box>
  )
}
