import {
  ContentCopyRounded,
  FolderOpenRounded,
  ManageSearchRounded,
  SearchRounded,
  SecurityRounded,
} from '@mui/icons-material'
import {
  Box,
  Divider,
  LinearProgress,
  ListItemIcon,
  Menu,
  MenuItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { BaseEmpty, BaseSearchBox } from '@/components/base'
import type { TrafficRow } from '@/hooks/use-traffic-stats'
import { showNotice } from '@/services/notice-service'
import parseTraffic from '@/utils/parse-traffic'

import {
  copyText,
  googleSearch,
  openExternal,
  openVtDomain,
  openVtFile,
  revealPath,
  sha256File,
} from './inspect-actions'

const formatBytes = (n: number) => {
  const [val, unit] = parseTraffic(n)
  return `${val} ${unit}`.trim()
}

interface Props {
  rows: TrafficRow[]
  nameLabel: string
  mode: 'app' | 'host'
}

interface Ctx {
  x: number
  y: number
  row: TrafficRow
}

export const TrafficTable = ({ rows, nameLabel, mode }: Props) => {
  const { t } = useTranslation()
  const [match, setMatch] = useState<(s: string) => boolean>(() => () => true)
  const [ctx, setCtx] = useState<Ctx | null>(null)

  const filtered = rows.filter((r) => match(r.name))

  const close = () => setCtx(null)

  const onHash = async (row: TrafficRow) => {
    close()
    if (!row.path) return
    try {
      const hash = await sha256File(row.path)
      await copyText(hash)
      showNotice.success({
        key: 'statistics.inspect.hashCopied',
        params: { hash },
      })
      openVtFile(hash)
    } catch {
      showNotice.warning('statistics.inspect.hashFailed')
    }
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
      <Box sx={{ mb: 1 }}>
        <BaseSearchBox onSearch={(m) => setMatch(() => m)} />
      </Box>
      {filtered.length === 0 ? (
        <Box sx={{ flex: 1 }}>
          <BaseEmpty />
        </Box>
      ) : (
        <Box sx={{ flex: 1, overflow: 'auto' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: 36 }}>#</TableCell>
                <TableCell>{nameLabel}</TableCell>
                <TableCell align="right">
                  {t('statistics.columns.download')}
                </TableCell>
                <TableCell align="right">
                  {t('statistics.columns.upload')}
                </TableCell>
                <TableCell align="right">
                  {t('statistics.columns.total')}
                </TableCell>
                <TableCell sx={{ width: 140 }}>
                  {t('statistics.columns.share')}
                </TableCell>
                <TableCell align="right">
                  {t('statistics.columns.connections')}
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((r, idx) => (
                <TableRow
                  key={r.name}
                  hover
                  sx={{ cursor: 'context-menu' }}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    setCtx({ x: e.clientX, y: e.clientY, row: r })
                  }}
                >
                  <TableCell sx={{ color: 'text.disabled', fontSize: 12 }}>
                    {idx + 1}
                  </TableCell>
                  <TableCell className="mono" sx={{ maxWidth: 320 }}>
                    {r.name}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatBytes(r.download)}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatBytes(r.upload)}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}
                  >
                    {formatBytes(r.total)}
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <LinearProgress
                        variant="determinate"
                        value={Math.round(r.share * 1000) / 10}
                        sx={{ flex: 1, height: 6, borderRadius: 3 }}
                      />
                      <Box
                        sx={{
                          fontSize: 12,
                          width: 44,
                          textAlign: 'right',
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {(r.share * 100).toFixed(1)}%
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {r.connections}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      )}

      <Menu
        open={!!ctx}
        onClose={close}
        anchorReference="anchorPosition"
        anchorPosition={
          ctx ? { top: ctx.y, left: ctx.x } : { top: 0, left: 0 }
        }
        slotProps={{ paper: { sx: { minWidth: 230 } } }}
      >
        {mode === 'app' ? (
          <AppActions row={ctx?.row} onClose={close} onHash={onHash} />
        ) : (
          <HostActions row={ctx?.row} onClose={close} />
        )}
      </Menu>
    </Box>
  )
}

const AppActions = ({
  row,
  onClose,
  onHash,
}: {
  row?: TrafficRow
  onClose: () => void
  onHash: (row: TrafficRow) => void
}) => {
  const { t } = useTranslation()
  const hasPath = !!row?.path
  const run = (fn: () => void) => () => {
    fn()
    onClose()
  }
  return (
    <>
      <MenuItem onClick={run(() => copyText(row?.name ?? ''))}>
        <ListItemIcon>
          <ContentCopyRounded fontSize="small" />
        </ListItemIcon>
        {t('statistics.inspect.copyName')}
      </MenuItem>
      <MenuItem
        disabled={!hasPath}
        onClick={run(() => copyText(row?.path ?? ''))}
      >
        <ListItemIcon>
          <ContentCopyRounded fontSize="small" />
        </ListItemIcon>
        {t('statistics.inspect.copyPath')}
      </MenuItem>
      <MenuItem
        disabled={!hasPath}
        onClick={run(() => revealPath(row!.path!))}
      >
        <ListItemIcon>
          <FolderOpenRounded fontSize="small" />
        </ListItemIcon>
        {t('statistics.inspect.reveal')}
      </MenuItem>
      <Divider />
      <MenuItem onClick={run(() => googleSearch(`${row?.name ?? ''} process`))}>
        <ListItemIcon>
          <SearchRounded fontSize="small" />
        </ListItemIcon>
        {t('statistics.inspect.searchName')}
      </MenuItem>
      <MenuItem disabled={!hasPath} onClick={() => row && onHash(row)}>
        <ListItemIcon>
          <SecurityRounded fontSize="small" />
        </ListItemIcon>
        {t('statistics.inspect.searchVt')}
      </MenuItem>
    </>
  )
}

const HostActions = ({
  row,
  onClose,
}: {
  row?: TrafficRow
  onClose: () => void
}) => {
  const { t } = useTranslation()
  const host = row?.name ?? ''
  const run = (fn: () => void) => () => {
    fn()
    onClose()
  }
  return (
    <>
      <MenuItem onClick={run(() => copyText(host))}>
        <ListItemIcon>
          <ContentCopyRounded fontSize="small" />
        </ListItemIcon>
        {t('statistics.inspect.copyHost')}
      </MenuItem>
      <MenuItem onClick={run(() => googleSearch(host))}>
        <ListItemIcon>
          <SearchRounded fontSize="small" />
        </ListItemIcon>
        {t('statistics.inspect.googleHost')}
      </MenuItem>
      <MenuItem onClick={run(() => openVtDomain(host))}>
        <ListItemIcon>
          <SecurityRounded fontSize="small" />
        </ListItemIcon>
        {t('statistics.inspect.openVt')}
      </MenuItem>
      <Divider />
      <MenuItem onClick={run(() => openExternal(`https://${host}`))}>
        <ListItemIcon>
          <ManageSearchRounded fontSize="small" />
        </ListItemIcon>
        {t('statistics.inspect.openHost')}
      </MenuItem>
    </>
  )
}
