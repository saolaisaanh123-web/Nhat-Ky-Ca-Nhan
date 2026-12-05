import { useState } from 'react'
import { displayDate, type Entry, type Tracker } from './model'
import { summarize, writingHeatmap, type Period } from './journalSummary'
import { vnd } from './tracking'

export function JournalSummary({ entries, days, today, choose }: {
  entries: Entry[]; days: Tracker['days']; today: string; choose: (day: string) => void
}) {
  const [period, setPeriod] = useState<Period>('week')
  const [date, setDate] = useState(today)
  const totals = summarize(entries, days, date, period)
  return <>
    <section className="paper form">
      <h2>Tổng kết tuần và tháng</h2>
      <div className="actions">
        <button className="quiet" aria-pressed={period === 'week'} onClick={() => setPeriod('week')}>Tuần</button>
        <button className="quiet" aria-pressed={period === 'month'} onClick={() => setPeriod('month')}>Tháng</button>
        <label>Ngày kết thúc<input type="date" value={date} max={today} onChange={event => {
          if (event.target.value && event.target.value <= today) setDate(event.target.value)
        }} /></label>
      </div>
      <p>{displayDate(totals.start)} – {displayDate(date)}</p>
      <dl className="review-numbers">
        <div><dt>Bài đã viết</dt><dd>{totals.written}</dd></div>
        <div><dt>Ngày có nhật ký</dt><dd>{totals.writingDays}</dd></div>
        <div><dt>Ngày ghi cảm xúc</dt><dd>{totals.moods}</dd></div>
        <div><dt>Tổng chi</dt><dd>{vnd(totals.spending)}</dd></div>
        <div><dt>Tổng chống đẩy</dt><dd>{totals.pushups} cái</dd></div>
      </dl>
    </section>
    <section className="paper form">
      <h2>Heatmap viết nhật ký</h2>
      <p className="heatmap-legend"><span data-level="0" /> 0 bài <span data-level="1" /> 1 bài <span data-level="2" /> 2 bài <span data-level="3" /> 3 bài trở lên</p>
      <div className="heatmap-scroll" tabIndex={0} aria-label="Bản đồ viết nhật ký 26 tuần">
        <div className="heatmap">{writingHeatmap(entries, today).map(({ day, count, future }) => future
          ? <span key={day} aria-hidden="true" /> : <button type="button" key={day} data-level={Math.min(count, 3)}
            title={displayDate(day) + ' · ' + count + ' bài'} aria-label={day + ', ' + count + ' bài'}
            onClick={() => choose(day)} />)}</div>
      </div>
    </section>
  </>
}
