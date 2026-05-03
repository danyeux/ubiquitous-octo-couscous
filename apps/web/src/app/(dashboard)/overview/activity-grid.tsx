'use client';

import { useMemo, useRef, useEffect } from 'react';
import { Widget } from '@heroui-pro/react';
import { useT } from '@/lib/i18n';
import { sp } from '@bonuscard/shared';

const SQUARE = sp(4);
const GAP = sp(0.5);
const WEEK = SQUARE + GAP;
const MONTH_GAP = sp(4);

interface ActivityGridProps {
  dailyStamps: Array<{ stat_date: string; total_stamps: number }>;
}

type DayCell = { date: Date; iso: string; count: number };
type MonthGrid = { label: string; weekCount: number; cells: (DayCell | null)[] };

function buildMonthGrids(
  dailyStamps: ActivityGridProps['dailyStamps'],
  locale: string,
): MonthGrid[] {
  const lookup = new Map<string, number>();
  for (const row of dailyStamps) {
    lookup.set(row.stat_date, Number(row.total_stamps) || 0);
  }

  const fmt = new Intl.DateTimeFormat(locale === 'cs' ? 'cs-CZ' : 'en-US', { month: 'long' });
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const start = new Date(today);
  start.setFullYear(start.getFullYear() - 1);
  start.setDate(1);

  const grids: MonthGrid[] = [];
  const cursor = new Date(start);

  while (
    cursor.getFullYear() < today.getFullYear() ||
    (cursor.getFullYear() === today.getFullYear() && cursor.getMonth() <= today.getMonth())
  ) {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const raw = fmt.format(cursor);
    const label = raw.charAt(0).toUpperCase() + raw.slice(1);
    const firstDayOfWeek = (new Date(year, month, 1).getDay() + 6) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();
    const weekCount = Math.ceil((daysInMonth + firstDayOfWeek) / 7);
    const cells: (DayCell | null)[] = Array.from({ length: weekCount * 7 }, () => null);

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(year, month, day);
      const row = (date.getDay() + 6) % 7;
      const col = Math.floor((day - 1 + firstDayOfWeek) / 7);
      const iso = date.toISOString().slice(0, 10);
      const isFuture = isCurrentMonth && day > today.getDate();
      cells[col * 7 + row] = { date, iso, count: isFuture ? 0 : (lookup.get(iso) ?? 0) };
    }

    grids.push({ label, weekCount, cells });
    cursor.setMonth(cursor.getMonth() + 1);
    cursor.setDate(1);
  }

  return grids;
}

function getIntensity(count: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (count === 0 || max === 0) return 0;
  const ratio = count / Math.max(max, 5);
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

const INTENSITY_CLASSES: Record<number, string> = {
  0: 'border border-dashed border-border bg-transparent',
  1: 'bg-accent/20',
  2: 'bg-accent/40',
  3: 'bg-accent/65',
  4: 'bg-accent/90',
};

const DAY_LABELS_EN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAY_LABELS_CS = ['Po', 'Ut', 'St', 'Ct', 'Pa', 'So', 'Ne'];

export function ActivityGrid({ dailyStamps }: ActivityGridProps) {
  const { t, locale } = useT('overview');
  const scrollRef = useRef<HTMLDivElement>(null);

  const monthGrids = useMemo(() => buildMonthGrids(dailyStamps, locale), [dailyStamps, locale]);

  const max = useMemo(() => {
    let currentMax = 0;
    for (const grid of monthGrids) {
      for (const cell of grid.cells) {
        if (cell && cell.count > currentMax) currentMax = cell.count;
      }
    }
    return currentMax;
  }, [monthGrids]);

  const dayLabels = locale === 'cs' ? DAY_LABELS_CS : DAY_LABELS_EN;

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(locale === 'cs' ? 'cs-CZ' : 'en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
    [locale],
  );

  const totalStamps = useMemo(
    () =>
      monthGrids.reduce(
        (sum, grid) => sum + grid.cells.reduce((gridSum, cell) => gridSum + (cell?.count ?? 0), 0),
        0,
      ),
    [monthGrids],
  );

  const activeDays = useMemo(
    () =>
      monthGrids.reduce(
        (sum, grid) => sum + grid.cells.filter((cell) => (cell?.count ?? 0) > 0).length,
        0,
      ),
    [monthGrids],
  );

  const summaryText = t('activitySummary', {
    days: activeDays,
    total: totalStamps,
  });

  const contentWidth = useMemo(() => {
    let total = 0;
    for (const grid of monthGrids) {
      total += grid.weekCount * WEEK - GAP;
    }
    total += (monthGrids.length - 1) * MONTH_GAP;
    return total;
  }, [monthGrids]);

  const monthColumns = useMemo(
    () =>
      monthGrids
        .map((grid, index) => {
          const width = grid.weekCount * WEEK - GAP;
          return index < monthGrids.length - 1 ? `${width + MONTH_GAP}px` : `${width}px`;
        })
        .join(' '),
    [monthGrids],
  );

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollLeft = element.scrollWidth;
  }, [monthGrids]);

  return (
    <Widget>
      <Widget.Header>
          <Widget.Title>{t('activityGrid')}</Widget.Title>
          <Widget.Description>{summaryText}</Widget.Description>
      </Widget.Header>
      <Widget.Content className="pt-0" style={{ overflow: 'hidden' }}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
          <p>{summaryText}</p>
        </div>
        <div className="flex">
          <div className="flex-shrink-0 pr-2">
            <div className="text-[10px] invisible leading-normal">&nbsp;</div>
            <div
              className="grid text-[10px] text-muted"
              style={{
                gridTemplateRows: `repeat(7, ${SQUARE}px)`,
                gap: GAP,
              }}
            >
              {dayLabels.map((label) => (
                <span key={label} className="flex items-center leading-none">
                  {label}
                </span>
              ))}
            </div>
          </div>

          <div
            ref={scrollRef}
            className="flex-1"
            style={{ overflowX: 'auto', overflowY: 'hidden', minWidth: 0 }}
          >
            <div style={{ width: contentWidth }}>
              <div
                className="grid text-[10px] text-muted leading-normal"
                style={{ gridTemplateColumns: monthColumns }}
              >
                {monthGrids.map((grid, index) => (
                  <span key={index}>{grid.label}</span>
                ))}
              </div>

              <div style={{ display: 'flex', gap: MONTH_GAP }}>
                {monthGrids.map((grid, gridIndex) => (
                  <div
                    key={gridIndex}
                    className="grid"
                    style={{
                      gridAutoFlow: 'column',
                      gridAutoColumns: SQUARE,
                      gridTemplateRows: `repeat(7, ${SQUARE}px)`,
                      gap: GAP,
                    }}
                  >
                    {grid.cells.map((cell, cellIndex) => {
                      if (!cell) {
                        return (
                          <div
                            key={`empty-${gridIndex}-${cellIndex}`}
                            style={{ width: SQUARE, height: SQUARE }}
                          />
                        );
                      }

                      const intensity = getIntensity(cell.count, max);
                      const formatted = dateFormatter.format(cell.date);
                      const tooltipText =
                        cell.count > 0
                          ? t('stampsCount', { count: String(cell.count), date: formatted })
                          : t('noStamps', { date: formatted });

                      return (
                        <button
                          key={cell.iso}
                          type="button"
                          title={tooltipText}
                          className={`rounded-[2px] cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${INTENSITY_CLASSES[intensity]}`}
                          style={{ width: SQUARE, height: SQUARE }}
                          aria-label={tooltipText}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </Widget.Content>
    </Widget>
  );
}
