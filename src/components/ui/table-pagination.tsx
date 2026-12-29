import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export interface TablePaginationProps {
  totalItems: number
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
  pageSizeOptions?: readonly number[]
}

const DEFAULT_SIZES = [10, 20, 50, 100] as const

export function TablePagination({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_SIZES,
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1
  const end = Math.min(totalItems, safePage * pageSize)

  if (totalItems === 0) return null

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/75 px-4 py-3 text-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          Menampilkan{' '}
          <strong className="font-semibold text-foreground">
            {start.toLocaleString('id-ID')}–{end.toLocaleString('id-ID')}
          </strong>{' '}
          dari{' '}
          <strong className="font-semibold text-foreground">
            {totalItems.toLocaleString('id-ID')}
          </strong>{' '}
          data
        </span>

        <div className="flex items-center gap-1.5">
          <span>Baris:</span>
          <Select
            value={String(pageSize)}
            onValueChange={(v) => {
              if (v !== null) {
                onPageSizeChange(Number(v))
                onPageChange(1)
              }
            }}
          >
            <SelectTrigger
              aria-label="Jumlah baris per halaman"
              className="h-7 min-w-[68px] rounded-md px-2 text-xs"
            >
              <SelectValue>{pageSize}</SelectValue>
            </SelectTrigger>
            <SelectContent align="start">
              {pageSizeOptions.map((sz) => (
                <SelectItem key={sz} value={String(sz)}>
                  {sz}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Halaman pertama"
          disabled={safePage <= 1}
          onClick={() => onPageChange(1)}
        >
          <ChevronsLeft className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Halaman sebelumnya"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          <ChevronLeft className="size-3.5" />
        </Button>
        <span className="tabular-nums px-2 font-semibold text-foreground">
          {safePage.toLocaleString('id-ID')} / {totalPages.toLocaleString('id-ID')}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Halaman berikutnya"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          <ChevronRight className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Halaman terakhir"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(totalPages)}
        >
          <ChevronsRight className="size-3.5" />
        </Button>
      </div>
    </div>
  )
}
